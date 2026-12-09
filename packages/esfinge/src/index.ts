export * from "./tipos";
export { FONTES, DISPOSITIVOS } from "./fontes";
export { REGRAS } from "./regras";
export { extrairRegras, type RegraManual } from "./extrator";
export { lerOcorrencias, paraLinhas, normalizarCodigo, type Ocorrencia } from "./leitor";
export { diagnosticar, relatorioPorEnte, buscarRegra, buscarFonte, AVISO, type Diagnostico, type ItemDiagnostico, type LinhaEnte } from "./diagnostico";
export const VERSAO_BASE = { id: "tce-ms-manual-2026-v2.0", manualFonteId: "MANUAL-2026-V2", geradaEm: "2026-12-09" } as const;
