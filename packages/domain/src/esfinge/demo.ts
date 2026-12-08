import type { UgPrazo } from "./prazos";

export const demo = {
  hoje: "2026-12-02",
  regraPrazo: { diaDoMesSeguinte: 5 },
  textos: {
    con708: "Remessa de Pessoal 11/2026 retornou: CON708 - dados ativos sem ingresso correspondente (3 agentes).",
    http400Con266: "Erro ao enviar: HTTP 400. Mensagem interna: CON266 peça exigida ausente (PDF assinado sem pesquisa textual).",
    pergunta: "quem ratifica a câmara?",
  },
  ugs: [
    { id: "ug-1", nome: "Prefeitura Municipal de Exemplo", tipo: "Executivo", tribunal: "TCE-MS", modulos: [
      { modulo: "Contábil", competencia: "2026-10", remetido: true, ratificado: true },
      { modulo: "Pessoal", competencia: "2026-10", remetido: true, ratificado: false },
    ] },
    { id: "ug-2", nome: "Câmara Municipal de Exemplo", tipo: "Legislativo", tribunal: "TCE-MS", modulos: [
      { modulo: "Contábil", competencia: "2026-11", remetido: false, ratificado: false },
    ] },
    { id: "ug-3", nome: "Fundo Municipal de Saúde de Exemplo", tipo: "Fundo", tribunal: "TCE-MS", modulos: [
      { modulo: "Jurídicos", competencia: "2026-12", remetido: true, ratificado: false },
    ] },
    { id: "ug-4", nome: "Prefeitura de Município Catarinense Fictício", tipo: "Executivo", tribunal: "TCE-SC", modulos: [
      { modulo: "Contábil", competencia: "2026-09", remetido: false, ratificado: false },
    ] },
  ] as UgPrazo[],
};
