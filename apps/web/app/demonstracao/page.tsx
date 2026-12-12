import type { Metadata } from "next";
import { risco } from "@contratacao/domain";
import Link from "next/link";
import { MarcaCicloGov } from "@/components/marca";
import { Selo } from "@/components/ui";
import { formatarData } from "@/lib/formatar";
import { montarDemonstracao, type CartaoGestaoDemo, type Celula, type Destaque, type EtapaDemo, type TabelaDemo, type Tom } from "@/lib/demonstracao";

// Página pública, somente leitura e sem banco: é gerada uma vez no build a partir dos motores do domínio.
export const dynamic = "force-static";

export const metadata: Metadata = {
  title: "Demonstração | CicloGov",
  description: "Um caso fictício percorre o ciclo da contratação pública, do planejamento à fiscalização, e mostra os módulos de gestão do contrato com os motores de cálculo do CicloGov.",
};

const PONTO: Record<Tom, string> = { neutro: "bg-slate-300", primario: "bg-primario", sucesso: "bg-sucesso", alerta: "bg-alerta", erro: "bg-erro" };

function CartaoDestaque({ d }: { d: Destaque }) {
  return (
    <div className="rounded-card border border-borda bg-superficie p-4 shadow-card">
      <dt className="flex items-center gap-2 text-xs font-medium text-texto-suave">
        <span className={`size-1.5 shrink-0 rounded-full ${PONTO[d.tom]}`} aria-hidden />
        {d.rotulo}
      </dt>
      <dd className="tabular mt-1.5 text-xl font-semibold leading-tight tracking-tight text-texto">{d.valor}</dd>
      {d.detalhe && <dd className="mt-1 text-xs text-texto-suave">{d.detalhe}</dd>}
    </div>
  );
}

function CelulaTabela({ celula, direita, cabecalho }: { celula: Celula; direita: boolean; cabecalho: boolean }) {
  const classe = `px-4 py-2.5 align-top ${direita ? "tabular whitespace-nowrap text-right" : "text-left"}`;
  const conteudo = celula.tom ? <Selo tom={celula.tom}>{celula.texto}</Selo> : celula.texto;
  return cabecalho ? <th scope="row" className={`${classe} font-medium text-texto`}>{conteudo}</th> : <td className={classe}>{conteudo}</td>;
}

function Tabela({ tabela }: { tabela: TabelaDemo }) {
  return (
    <figure className="overflow-hidden rounded-card border border-borda bg-superficie shadow-card">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[34rem] text-sm">
          <caption className="border-b border-borda px-4 py-3 text-left text-sm font-semibold text-texto">{tabela.titulo}</caption>
          <thead>
            <tr className="border-b border-borda bg-slate-50/70 text-xs font-semibold text-texto-suave">
              {tabela.colunas.map((col) => (
                <th key={col.rotulo} scope="col" className={`px-4 py-2.5 ${col.alinhar === "direita" ? "text-right" : "text-left"}`}>{col.rotulo}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-borda">
            {tabela.linhas.map((linha, i) => (
              <tr key={i}>
                {linha.map((celula, j) => (
                  <CelulaTabela key={j} celula={celula} direita={tabela.colunas[j]?.alinhar === "direita"} cabecalho={j === 0} />
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {tabela.nota && <figcaption className="border-t border-borda bg-slate-50/70 px-4 py-2.5 text-xs text-texto-suave">{tabela.nota}</figcaption>}
    </figure>
  );
}

function Etapa({ etapa, totalCiclo, totalGestao }: { etapa: EtapaDemo; totalCiclo: number; totalGestao: number }) {
  const idTitulo = `${etapa.id}-titulo`;
  return (
    <section id={etapa.id} aria-labelledby={idTitulo} className="scroll-mt-16 border-t border-borda-forte pt-8">
      <header className="flex gap-4">
        <span className="tabular grid size-10 shrink-0 place-items-center rounded-full bg-marinho font-serif text-lg font-semibold text-white" aria-hidden>{etapa.ordem}</span>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-texto-suave">
            {etapa.bloco === "ciclo" ? `Etapa ${etapa.ordem} de ${totalCiclo}` : `Módulo de gestão ${etapa.ordem - totalCiclo} de ${totalGestao}`}
          </p>
          <h2 id={idTitulo} className="font-serif text-2xl font-semibold tracking-[-0.01em] text-texto">{etapa.titulo}</h2>
          <p className="mt-1.5 max-w-3xl text-[0.9375rem] text-texto-suave">{etapa.resumo}</p>
        </div>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]">
        <div className="space-y-5">
          <div>
            <h3 className="text-sm font-semibold text-texto">O que o servidor faz</h3>
            <ul className="mt-2 space-y-2 text-sm text-texto">
              {etapa.servidor.map((s) => (
                <li key={s} className="flex gap-2.5"><span className="mt-2 size-1.5 shrink-0 rounded-full bg-primario" aria-hidden />{s}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-card border border-borda bg-primario-suave/60 p-4">
            <h3 className="text-sm font-semibold text-primario-escuro">Fundamento</h3>
            <ul className="mt-2 space-y-2.5 text-[0.8125rem] leading-relaxed text-texto">
              {etapa.fundamento.map((f) => <li key={f}>{f}</li>)}
            </ul>
          </div>
        </div>

        <div className="min-w-0 space-y-4">
          <h3 className="text-sm font-semibold text-texto">O que o CicloGov calcula</h3>
          <dl className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {etapa.destaques.map((d) => <CartaoDestaque key={d.rotulo} d={d} />)}
          </dl>
          {etapa.tabelas.map((t) => <Tabela key={t.titulo} tabela={t} />)}
          {etapa.alertas.length > 0 && (
            <div className="rounded-card border border-amber-200 bg-alerta-suave/60 p-4">
              <h4 className="text-sm font-semibold text-alerta">Alertas emitidos nesta etapa</h4>
              <ul className="mt-2 list-disc space-y-1.5 pl-5 text-sm text-texto">
                {etapa.alertas.map((a) => <li key={a}>{a}</li>)}
              </ul>
            </div>
          )}
          <p className="text-xs text-texto-suave">
            Calculado por: {etapa.motores.map((m, i) => (
              <span key={m}>{i > 0 && ", "}<code className="font-mono text-[0.6875rem]">{m}</code></span>
            ))}
          </p>
        </div>
      </div>
    </section>
  );
}

const COR_RISCO: Record<risco.NivelRisco, string> = {
  baixo: "bg-emerald-50 text-emerald-900",
  medio: "bg-amber-100 text-amber-900",
  alto: "bg-orange-200 text-orange-950",
  critico: "bg-red-200 text-red-950",
};

type VisualGestao = NonNullable<CartaoGestaoDemo["visual"]>;

function MatrizRiscos({ linhas }: Extract<VisualGestao, { tipo: "matriz" }>) {
  return (
    <table className="mt-3 w-full table-fixed border-separate border-spacing-1 text-center text-xs">
      <caption className="mb-1 text-left text-texto-suave">Quantidade de riscos por probabilidade e impacto</caption>
      <thead>
        <tr>
          <th scope="col" className="w-20 break-words text-left font-medium">Probabilidade</th>
          {linhas[0]?.map(({ impacto }) => (
            <th key={impacto} scope="col"><span className="sr-only">Impacto </span>{impacto}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {linhas.map((linha) => (
          <tr key={linha[0]!.probabilidade}>
            <th scope="row">{linha[0]!.probabilidade}</th>
            {linha.map(({ impacto, nivel, quantidade }) => (
              <td key={impacto} className={`rounded py-1 ${COR_RISCO[nivel]}`}>
                <span className="sr-only">{risco.ROTULO_NIVEL[nivel]}, quantidade </span>{quantidade}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function CurvaS({ pontos, competenciaAtual }: Extract<VisualGestao, { tipo: "curva" }>) {
  const realizados = pontos.filter((p) => p.competencia <= competenciaAtual);
  const escala = Math.max(1, pontos.at(-1)?.valorPrevistoAcumulado ?? 0, realizados.at(-1)?.valorRealizadoAcumulado ?? 0);
  const moedaEixo = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL", notation: "compact" });
  const x = (i: number) => 78 + ((i + 1) * 202) / pontos.length;
  const y = (valor: number) => 88 - (valor / escala) * 72;
  const previsto = pontos.map((p, i) => `${x(i)},${y(p.valorPrevistoAcumulado)}`);
  const realizado = realizados.map((p, i) => `${x(i)},${y(p.valorRealizadoAcumulado)}`);

  return (
    <figure className="mt-3">
      <figcaption className="text-xs font-medium text-texto-suave">Curva S de valores acumulados</figcaption>
      <svg viewBox="0 0 320 112" role="img" aria-label="Curva S do valor previsto e do valor realizado até a data-base" className="w-full max-w-sm">
        {[0, escala / 2, escala].map((valor) => (
          <g key={valor} className="text-texto-suave">
            <line x1="78" x2="300" y1={y(valor)} y2={y(valor)} className="stroke-borda-forte" />
            <text x="73" y={y(valor) + 4} textAnchor="end" fill="currentColor" fontSize="11">{moedaEixo.format(valor)}</text>
          </g>
        ))}
        <polyline points={["78,88", ...previsto].join(" ")} fill="none" stroke="currentColor" strokeWidth="3" className="text-primario" />
        <polyline points={["78,88", ...realizado].join(" ")} fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="6 4" className="text-emerald-700" />
        {pontos.map(({ competencia }, i) => (
          <text key={competencia} x={x(i)} y="105" textAnchor="middle" fill="currentColor" fontSize="11" className="text-texto-suave">
            {competencia.slice(5)}/{competencia.slice(0, 4)}
          </text>
        ))}
      </svg>
      <div className="flex flex-wrap gap-4 text-xs">
        <span className="flex items-center gap-2"><span className="w-5 border-t-2 border-primario" />Previsto</span>
        <span className="flex items-center gap-2"><span className="w-5 border-t-2 border-dashed border-emerald-700" />Realizado</span>
      </div>
    </figure>
  );
}

function CartaoGestao({ cartao }: { cartao: CartaoGestaoDemo }) {
  const { visual } = cartao;
  return (
    <article id={cartao.id} className="scroll-mt-16 rounded-card border border-borda bg-superficie p-4 shadow-card sm:p-5">
      <h3 className="text-base font-semibold text-texto">{cartao.titulo}</h3>
      <p className="mt-1 text-sm text-texto-suave">{cartao.resumo}</p>
      <p className="mt-3 text-sm font-semibold text-primario-escuro">{cartao.exemplo}</p>
      {cartao.detalhe && <p className="mt-1 text-xs text-texto-suave">{cartao.detalhe}</p>}
      {visual?.tipo === "matriz" && <MatrizRiscos {...visual} />}
      {visual?.tipo === "curva" && <CurvaS {...visual} />}
      {visual?.tipo === "portaria" && (
        <details className="mt-3 text-sm">
          <summary className="cursor-pointer font-medium text-primario-escuro">Ver trecho da minuta</summary>
          <p className="mt-2 whitespace-pre-line text-texto-suave">{visual.trecho}</p>
        </details>
      )}
    </article>
  );
}

const curto = (hash: string | null) => (hash ? `${hash.slice(0, 12)}…` : "início da cadeia");

export default function PaginaDemonstracao() {
  const demo = montarDemonstracao();
  const { trilha, gestaoContrato } = demo;
  const totalCiclo = demo.etapas.filter((e) => e.bloco === "ciclo").length;
  const totalGestao = demo.etapas.length - totalCiclo;

  return (
    <div className="min-h-screen bg-fundo">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-30 focus:rounded-lg focus:bg-white focus:px-3 focus:py-2 focus:text-sm focus:font-semibold focus:shadow-card">Pular para o conteúdo</a>

      <p role="note" className="sticky top-0 z-20 border-b border-amber-300 bg-alerta-suave px-4 py-2 text-center text-sm font-semibold text-alerta">
        {demo.aviso}. Nenhum órgão, pessoa, empresa ou processo real aparece nesta página.
      </p>

      <header className="bg-marinho text-white">
        <div className="mx-auto w-full max-w-6xl px-5 pb-10 pt-6 sm:px-8">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <MarcaCicloGov claro subtitulo="Demonstração" />
            <Link href="/login" className="rounded-lg border border-white/30 px-3.5 py-2 text-sm font-semibold text-white hover:bg-white/10">Entrar</Link>
          </div>
          <h1 className="mt-10 max-w-3xl font-serif text-[2rem] font-semibold leading-[1.15] tracking-[-0.02em] sm:text-[2.5rem]">Uma compra pública, do plano anual ao pagamento.</h1>
          <p className="mt-4 max-w-2xl text-base text-slate-300">
            A {demo.orgao} precisa trocar computadores. Acompanhe o mesmo processo em cinco etapas e, depois, os módulos de gestão do contrato: em cada um, o que o servidor informa, o que o sistema calcula e em que a regra se apoia.
          </p>
          <p className="mt-3 max-w-2xl text-sm text-slate-400">Os números abaixo saem dos mesmos motores de cálculo do sistema, aplicados aos dados fictícios da demonstração.</p>
          <a href="#gestao-contrato" className="mt-5 inline-block text-sm font-semibold text-white underline underline-offset-4 hover:text-slate-300">Ver os módulos de gestão do contrato</a>
        </div>
      </header>

      <nav aria-label="Etapas do ciclo" className="border-b border-borda bg-superficie">
        <ol className="mx-auto flex w-full max-w-6xl gap-1 overflow-x-auto px-3 py-2 sm:px-6">
          {demo.etapas.map((e) => (
            <li key={e.id} className="shrink-0">
              <a href={`#${e.id}`} className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-texto hover:bg-primario-suave">
                <span className="tabular grid size-5 place-items-center rounded-full bg-primario-suave text-xs font-semibold text-primario-escuro" aria-hidden>{e.ordem}</span>
                {e.titulo}
              </a>
            </li>
          ))}
          <li className="shrink-0"><a href="#atas" className="block rounded-lg px-3 py-2 text-sm font-medium hover:bg-primario-suave">Atas de registro de preços</a></li>
          <li className="shrink-0">
            <a href="#trilha" className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-texto hover:bg-primario-suave">O que fica registrado</a>
          </li>
        </ol>
      </nav>

      <main id="conteudo" className="mx-auto w-full max-w-6xl space-y-10 px-5 py-8 sm:px-8">
        <section aria-labelledby="caso-titulo">
          <h2 id="caso-titulo" className="text-sm font-semibold text-texto">O caso</h2>
          <p className="mt-1 max-w-3xl text-[0.9375rem] text-texto-suave">{demo.objeto}</p>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {demo.resumo.map((d) => <CartaoDestaque key={d.rotulo} d={d} />)}
          </dl>
        </section>

        {demo.etapas.map((e) => <Etapa key={e.id} etapa={e} totalCiclo={totalCiclo} totalGestao={totalGestao} />)}

        <section id="gestao-contrato" aria-labelledby="gestao-contrato-titulo" className="scroll-mt-16 border-t border-borda-forte pt-8">
          <h2 id="gestao-contrato-titulo" className="font-serif text-2xl font-semibold tracking-[-0.01em] text-texto">Gestão do contrato</h2>
          <p className="mt-1.5 text-sm text-texto-suave">{gestaoContrato.objeto}. Data-base de {formatarData(gestaoContrato.dataBase)}.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <CartaoGestao cartao={demo.pagamentos} />
            <Link href="/transparencia/demonstracao" className="font-semibold text-primario underline underline-offset-4">
              Abrir portal de transparência fictício
            </Link>
            {gestaoContrato.cartoes.map((cartao) => <CartaoGestao key={cartao.id} cartao={cartao} />)}
          </div>
        </section>

        <section id="atas" aria-labelledby="atas-titulo" className="scroll-mt-16 border-t border-borda-forte pt-8">
          <h2 id="atas-titulo" className="font-serif text-2xl font-semibold tracking-[-0.01em] text-texto">Atas de registro de preços</h2>
          <p className="mt-1.5 text-sm text-texto-suave">Acompanhe a vigência, o consumo e o saldo dos itens com duas atas fictícias.</p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            {demo.atasRegistro.map((ata) => (
              <CartaoGestao key={ata.numero} cartao={{
                id: ata.numero, titulo: `Ata ${ata.numero}`, resumo: ata.objeto,
                exemplo: ata.situacao === "cancelada" ? "Ata cancelada" : ata.vigencia.situacao === "a_vencer" ? `A vencer em ${ata.vigencia.diasRestantes} dias` : `${ata.indicadores.consumoPercentual}% de consumo`,
                detalhe: `${ata.prorrogadaAte ? "Vigência prorrogada até" : "Fim de vigência registrado em"} ${formatarData(ata.vigencia.fim)}. Saldo de ${Number(ata.indicadores.itens[0]?.quantidadeSaldo ?? 0)} unidades.`,
              }} />
            ))}
          </div>
        </section>

        <section id="trilha" aria-labelledby="trilha-titulo" className="scroll-mt-16 border-t border-borda-forte pt-8">
          <h2 id="trilha-titulo" className="font-serif text-2xl font-semibold tracking-[-0.01em] text-texto">O que fica registrado</h2>
          <p className="mt-1.5 max-w-3xl text-[0.9375rem] text-texto-suave">
            A trilha de auditoria abaixo reúne os eventos do exemplo de compra de computadores. O hash de um evento inclui o hash do anterior, então mudar qualquer registro antigo quebra a sequência dali em diante.
          </p>

          <div className="mt-5 overflow-hidden rounded-card border border-borda bg-superficie shadow-card">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[44rem] text-sm">
                <caption className="border-b border-borda px-4 py-3 text-left text-sm font-semibold text-texto">Trilha do caso: {trilha.eventos.length} eventos encadeados</caption>
                <thead>
                  <tr className="border-b border-borda bg-slate-50/70 text-left text-xs font-semibold text-texto-suave">
                    <th scope="col" className="px-4 py-2.5 text-right">Nº</th>
                    <th scope="col" className="px-4 py-2.5">Data</th>
                    <th scope="col" className="px-4 py-2.5">Etapa</th>
                    <th scope="col" className="px-4 py-2.5">Evento</th>
                    <th scope="col" className="px-4 py-2.5">Hash anterior</th>
                    <th scope="col" className="px-4 py-2.5">Hash do evento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-borda">
                  {trilha.eventos.map((ev) => (
                    <tr key={ev.sequencia}>
                      <td className="tabular px-4 py-2.5 text-right text-texto-suave">{ev.sequencia}</td>
                      <td className="tabular whitespace-nowrap px-4 py-2.5">{formatarData(ev.criadoEm)}</td>
                      <td className="px-4 py-2.5 text-texto-suave">{ev.etapa}</td>
                      <th scope="row" className="px-4 py-2.5 text-left font-medium text-texto">{ev.descricao}</th>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-texto-suave">{curto(ev.hashAnterior)}</td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-xs text-verificado"><span title={ev.hash}>{curto(ev.hash)}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="border-t border-borda bg-slate-50/70 px-4 py-2.5 text-xs text-texto-suave">{trilha.algoritmo}. Hashes abreviados na tela; o registro guarda os 64 caracteres.</p>
          </div>

          <div className="mt-4 grid gap-3 md:grid-cols-2">
            <div className="rounded-card border border-borda bg-superficie p-4 shadow-card">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-texto">Verificação da cadeia <Selo tom={trilha.integra ? "sucesso" : "erro"}>{trilha.integra ? "Íntegra" : "Quebrada"}</Selo></p>
              <p className="mt-1.5 text-sm text-texto-suave">Os {trilha.eventos.length} hashes foram recalculados do primeiro ao último e conferem com os gravados.</p>
            </div>
            <div className="rounded-card border border-borda bg-superficie p-4 shadow-card">
              <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-texto">E se alguém alterar um registro? <Selo tom={trilha.adulteracao.detectada ? "erro" : "neutro"}>{trilha.adulteracao.detectada ? `Quebra no evento ${trilha.adulteracao.falhaEm}` : "Não detectada"}</Selo></p>
              <p className="mt-1.5 text-sm text-texto-suave">Simulação: {trilha.adulteracao.descricao} A mesma verificação aponta o evento {trilha.adulteracao.sequenciaAlterada} como o ponto da quebra.</p>
            </div>
          </div>
        </section>

        <footer className="border-t border-borda-forte pb-6 pt-6 text-sm text-texto-suave">
          <p className="max-w-3xl">{demo.notaRevisao}</p>
          <p className="mt-2 max-w-3xl">{demo.aviso}. Valores, datas, nomes e identificadores foram criados para este exemplo.</p>
          <p className="mt-4"><Link href="/login" className="inline-flex rounded-lg bg-primario px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-primario-escuro">Entrar no CicloGov</Link></p>
        </footer>
      </main>
    </div>
  );
}
