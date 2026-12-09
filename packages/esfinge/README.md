# @contratacao/esfinge

Base de conhecimento e motor de diagnóstico do e-Sfinge do TCE-MS. Pacote sem dependências: pode ser usado pelo CicloGov, por um ERP de gestão pública ou exposto como API.

## O que tem

- `FONTES`: documentos oficiais lidos para montar a base (número, data, publicação no DOETC, URL oficial, data de conferência).
- `DISPOSITIVOS`: artigos da Resolução TCE-MS 225/2024, com a redação vigente (alterações das Res. 232/2024, 244/2025, 296/2026 e 303/2026), cada um ligado à sua fonte.
- `REGRAS`: as 333 regras de consistência (CON e RNE) do capítulo 13 do Manual e-Sfinge 2026 v2.0, com fase, texto oficial, severidade, página, explicação em português claro e passos de correção.
- `diagnosticar(texto)`: lê o retorno colado (texto, JSON ou CSV), acha os códigos, ordena impeditivas primeiro e devolve regra, fonte, dispositivos e efeito.
- `relatorioPorEnte(texto)`: agrupa ocorrências por unidade gestora, para quem acompanha vários entes.

## Regra de conteúdo

Só entra norma ou regra que foi aberta na fonte oficial. O texto oficial (descrição, condição, severidade) é gerado pelo extrator e não se edita à mão. A explicação e os passos de correção (`src/explicacoes.json`) parafraseiam a regra oficial e não citam norma.

## Como atualizar quando o TCE-MS publicar novo manual

1. Extraia o texto do PDF por página, com a linha `=== PAGINA N ===` antes de cada página.
2. Cadastre o novo manual em `src/fontes.ts` (id, data, URL, data de conferência).
3. Rode `pnpm --filter @contratacao/esfinge extrair <manual.txt> <ID-DA-FONTE> > src/regras-manual.gerado.ts`.
4. Rode os testes: eles acusam código novo sem explicação. Escreva a explicação das regras novas ou alteradas em `src/explicacoes.json` e ajuste a contagem no teste.
5. Confira o capítulo 14 (histórico de alterações) do manual para mudanças de severidade.
