import type { ResultadoConciliacao } from "./tipos";

const COLUNAS = ["tipo", "numeroContrato", "ano", "cnpj", "campo", "erp", "pncp", "severidade", "prazoLimite", "diasUteisAtraso", "mensagem"];

function celula(v: string | number): string {
  let s = String(v);
  if (/^[\t\r\n]/.test(s) || /^\s*[=+@]/.test(s) || (/^\s*-/.test(s) && !/^-\d+(?:[.,]\d+)?$/.test(s))) s = `'${s}`;
  return /[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function exportarCsv(r: ResultadoConciliacao, { incluirReferencias = true } = {}): string {
  const linhas: (string | number)[][] = [];
  const referencia = incluirReferencias ? " (Lei 14.133/2021, art. 94)" : "";
  for (const c of r.casados) {
    const base = [c.tipoCasamento === "exato" ? "casado" : "casado_por_aproximacao", c.erp.numeroContrato, c.erp.ano, c.erp.cnpjFornecedor] as const;
    if (c.tipoCasamento === "casado_por_aproximacao" && c.divergencias.length === 0) {
      linhas.push([...base, "", "", "", "baixa", c.prazoLimite, c.diasUteisAtraso, "Casado por aproximação (CNPJ, valor e data). Sinal para revisão."]);
    }
    for (const d of c.divergencias) {
      linhas.push([...base, d.campo, d.erp, d.pncp, d.severidade, c.prazoLimite, c.diasUteisAtraso, d.mensagem]);
    }
  }
  for (const f of r.publicadosForaDoPrazo) {
    linhas.push([
      "publicado_fora_do_prazo", f.erp.numeroContrato, f.erp.ano, f.erp.cnpjFornecedor, "dataPublicacaoPncp", f.prazoLimite, f.pncp.dataPublicacaoPncp ?? "", "media", f.prazoLimite, f.diasUteisAtraso,
      `Publicado com ${f.diasUteisAtraso} dia(s) útil(eis) de atraso em relação ao prazo${referencia}. Sinal para revisão.`,
    ]);
  }
  for (const s of r.soNoErp) {
    const atrasada = s.situacao === "publicacao_atrasada";
    linhas.push([
      atrasada ? "so_no_erp_atrasado" : "so_no_erp_no_prazo", s.erp.numeroContrato, s.erp.ano, s.erp.cnpjFornecedor, "", "", "", atrasada ? "alta" : "baixa", s.prazoLimite, s.diasUteisAtraso,
      atrasada
        ? `Não localizado no PNCP e prazo de divulgação vencido há ${s.diasUteisAtraso} dia(s) útil(eis)${referencia}. Sinal para revisão.`
        : `Não localizado no PNCP; ainda dentro do prazo de divulgação até ${s.prazoLimite}. Acompanhar.`,
    ]);
  }
  for (const p of r.soNoPncp) {
    linhas.push(["so_no_pncp", p.numeroContratoEmpenho, p.anoContrato, p.niFornecedor, "", "", p.numeroControlePNCP, "media", "", 0, "Publicado no PNCP sem correspondente na base do ERP. Sinal para revisão."]);
  }
  const resumo = r.resumo;
  const cab = COLUNAS.join(";");
  const corpo = linhas.map((l) => l.map(celula).join(";"));
  const rodape = `# Conformidade: ${String(resumo.percentualConformidade).replace(".", ",")}% (${resumo.conformes} de ${resumo.total}).${incluirReferencias ? ` ${r.nota}` : ""}`;
  return [cab, ...corpo, celula(rodape)].join("\n");
}
