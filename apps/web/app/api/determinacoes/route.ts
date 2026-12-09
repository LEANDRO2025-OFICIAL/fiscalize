import { and, desc, eq, ne } from "drizzle-orm";
import { evidenciasControle, origensControle, recomendacoesControle, situacoesControle, usuario } from "@contratacao/db/schema";
import { ACEITA, gravarArquivo, LIMITE_BYTES, validarArquivo } from "@/lib/armazenamento";
import { campo, dataCivil, gravarControle, identificador, rejeitar } from "@/lib/planejamento-controle";

export async function POST(request: Request) {
  return gravarControle(request, async (form, tx, orgaoId, atorId, auditar) => {
    const acao = campo(form, "acao", 32, true);
    if (acao === "criar_recomendacao" || acao === "atualizar_recomendacao") {
      const prazo = dataCivil(form, "prazo", true)!;
      const responsavelId = identificador(form, "responsavelId");
      const [responsavel] = await tx.select({ id: usuario.id }).from(usuario)
        .where(and(eq(usuario.id, responsavelId), eq(usuario.organizacaoId, orgaoId), ne(usuario.papel, "fornecedor")));
      if (!responsavel) rejeitar("Selecione um responsável do órgão.");

      if (acao === "atualizar_recomendacao") {
        const id = identificador(form, "recomendacaoId");
        const situacaoInformada = campo(form, "situacao", 32, true);
        const situacao = situacoesControle.find((opcao) => opcao === situacaoInformada);
        if (!situacao) rejeitar("Situação inválida.");
        const dados = { situacao, prazo, responsavelId };
        const [atualizada] = await tx.update(recomendacoesControle).set({ ...dados, atualizadoEm: new Date() })
          .where(and(eq(recomendacoesControle.orgaoId, orgaoId), eq(recomendacoesControle.id, id))).returning();
        if (!atualizada) rejeitar("Recomendação não encontrada.", 404);
        await auditar("alteracao", "recomendacao_controle", id, dados);
        return { id };
      }

      const origemInformada = campo(form, "origem", 32, true);
      const origem = origensControle.find((opcao) => opcao === origemInformada);
      if (!origem) rejeitar("Selecione um órgão de controle válido.");
      const cicloAnteriorId = identificador(form, "cicloAnteriorId", false) || null;
      const reincidencia = campo(form, "reincidencia", 3) === "sim" || cicloAnteriorId !== null;
      if (cicloAnteriorId) {
        const [anterior] = await tx.select({ id: recomendacoesControle.id }).from(recomendacoesControle)
          .where(and(eq(recomendacoesControle.orgaoId, orgaoId), eq(recomendacoesControle.id, cicloAnteriorId)));
        if (!anterior) rejeitar("A recomendação do ciclo anterior não foi encontrada.", 404);
      }
      const dados = {
        origem, prazo, responsavelId, reincidencia, cicloAnteriorId,
        numero: campo(form, "numero", 80, true),
        processo: campo(form, "processo", 160) || null,
        tema: campo(form, "tema", 200, true),
        determinacao: campo(form, "determinacao", 4000, true),
      };
      const [nova] = await tx.insert(recomendacoesControle).values({ orgaoId, ...dados }).returning();
      await auditar("criacao", "recomendacao_controle", nova!.id, { ...dados, situacao: nova!.situacao });
      return { id: nova!.id };
    }

    if (acao !== "anexar_evidencia") rejeitar("Ação inválida.");
    const entidadeId = identificador(form, "recomendacaoId");
    const arquivo = form.get("arquivo");
    if (!(arquivo instanceof File) || !arquivo.size) rejeitar("Selecione um arquivo.");
    if (arquivo.size > LIMITE_BYTES) rejeitar("Arquivo acima do limite de 15 MB.", 413);
    if (!ACEITA.split(",").includes(`.${arquivo.name.split(".").pop()?.toLowerCase()}`)) {
      rejeitar("Formato não permitido. Use PDF, TXT, DOC, DOCX, PNG ou JPG.");
    }
    const bytes = Buffer.from(await arquivo.arrayBuffer());
    const validacao = validarArquivo(arquivo.name, bytes);
    if (!validacao.ok) rejeitar(validacao.erro);
    const nomeArquivo = Array.from(arquivo.name.replace(/[\x00-\x1f\x7f]/g, "")).slice(0, 200).join("");
    if (!nomeArquivo) rejeitar("Nome de arquivo inválido.");

    // O bloqueio na recomendação garante versões únicas mesmo com anexos simultâneos.
    const [recomendacao] = await tx.select({ id: recomendacoesControle.id }).from(recomendacoesControle)
      .where(and(eq(recomendacoesControle.orgaoId, orgaoId), eq(recomendacoesControle.id, entidadeId))).for("update");
    if (!recomendacao) rejeitar("Recomendação não encontrada.", 404);
    const [anterior] = await tx.select({ versao: evidenciasControle.versao }).from(evidenciasControle)
      .where(and(eq(evidenciasControle.orgaoId, orgaoId), eq(evidenciasControle.entidadeId, entidadeId)))
      .orderBy(desc(evidenciasControle.versao)).limit(1);
    const versao = (anterior?.versao ?? 0) + 1;

    const { chave, sha256 } = await gravarArquivo(orgaoId, bytes);
    const dados = { entidadeId, versao, nomeArquivo, hash: sha256, tamanho: arquivo.size, tipoMime: validacao.mime };
    const [evidencia] = await tx.insert(evidenciasControle)
      .values({ orgaoId, ...dados, arquivo: chave, autorId: atorId }).returning();
    await auditar("evidencia", "evidencia_controle", evidencia!.id, dados);
    return { id: evidencia!.id };
  });
}
