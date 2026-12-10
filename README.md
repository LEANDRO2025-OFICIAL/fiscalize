<p align="center"><img src="docs/imagens/banner.png" alt="CicloGov: ciclo das contratações públicas, com o módulo Fiscalize para contratos e medições" width="100%"></p>

# CicloGov: open-source suite for the Brazilian public procurement cycle

[![CI](https://github.com/LEANDRO2025-OFICIAL/fiscalize/actions/workflows/ci.yml/badge.svg)](https://github.com/LEANDRO2025-OFICIAL/fiscalize/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Node.js 20+](https://img.shields.io/badge/node-20+-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue.svg)](https://www.typescriptlang.org/)

> **EN:** CicloGov is an open-source suite for Brazilian public bodies to run the procurement cycle under **Law 14.133/2021**, from the annual procurement plan to contract oversight. It also covers audit-body determinations (TCU/TCE/CGU follow-up) and PNCP integration. Data is isolated per body with PostgreSQL Row-Level Security, and every change goes into a hash-chained, tamper-evident audit trail. Maintained by [LEANDRO2025-OFICIAL](https://github.com/LEANDRO2025-OFICIAL).

O CicloGov é uma suíte de código aberto para órgãos públicos gerenciarem o ciclo das contratações públicas sob a Lei nº 14.133/2021. O Fiscalize é o módulo de contratos e medições da suíte.

## Princípios

- **Tudo é minuta.** O software redige documentos em Word (ABNT) e Markdown para revisão humana. Ele não assina nem protocola nada.
- **Citação legal conferida na fonte.** Os artigos citados nas minutas e nas regras de conferência foram verificados na fonte oficial.
- **Isolamento por órgão.** Cada órgão só acessa os próprios dados, por Row-Level Security (RLS) no PostgreSQL.
- **Trilha de auditoria com hash encadeado.** Cada evento guarda o hash do anterior, e a verificação aponta onde a corrente foi alterada.

## Funcionalidades

Os módulos seguem o ciclo da contratação.

### Planejamento

- Plano de contratações anual por exercício, com importação do PCA a partir do PNCP.
- Itens com classe de risco calculada (criticidade, dependência, histórico e folga) e relatório de risco versionado.

### Fase preparatória

- Minutas de Estudo Técnico Preliminar (ETP), Termo de Referência (TR) e edital, em Word ABNT e Markdown.

### Licitação

- Cadastro de licitação pela tela, com validação que recusa dados inválidos em vez de truncá-los.
- Contrato gerado a partir da licitação, ligando a contratação à fiscalização.
- Conciliação com o PNCP e sinais de risco no RadarCompras.

### Contrato e fiscalização (Fiscalize)

- Cadastro de contratos e itens, equipe de fiscalização com gestor, fiscais e suplentes, minuta de portaria de designação e minuta de contrato em Word.
- Garantia contratual com alerta de vencimento e Instrumento de Medição de Resultado (IMR) com sugestão de glosa.
- Matriz de riscos 5×5 da execução e cronograma físico-financeiro com curva S do previsto e realizado.
- Diário de obra com resumo mensal de registros, dias impraticáveis e efetivo médio, e checklist de encerramento do contrato.
- Planilha orçamentária em CSV, com curva ABC e destaque dos itens da classe A nas medições.
- Medições com saldo por item, glosas, recebimentos e minutas de termo de recebimento provisório e definitivo.
- Ocorrências com foto e geolocalização, evidências com SHA-256 e mapa de obras.
- Minutas de relatório de fiscalização mensal e de notificação ao contratado, a partir de ocorrência ou penalidade.
- Linha do tempo do contrato.
- Controle do limite de acréscimos e supressões por aditivo (art. 125 da Lei 14.133/2021).
- Apoio à prorrogação de contratos contínuos (arts. 106 e 107), com alerta de vigência.
- Conferência de dosimetria e prazo de defesa das sanções (arts. 156 e 157).
- Dossiê em PDF para o Tribunal de Contas e modo Empresa, em que o fornecedor consulta os próprios contratos.

### Controle e gestão

- Painel do ciclo da contratação na tela inicial, com números do órgão.
- Central de alertas e agenda de prazos unificada, com exportação em calendário .ics e cadastro de feriados do órgão.
- Busca global com resultados agrupados.
- Painel de concentração de contratos por fornecedor, com índice HHI, e indicadores de desempenho por fornecedor.
- Relatório gerencial mensal do órgão em Word ABNT.
- Exportação CSV das listas principais, com proteção contra injeção de fórmula.
- Determinações do TCU, do TCE, da CGU e da auditoria interna, com responsável, prazo, reincidência e evidências versionadas. O pacote de domínio inclui o MonitorTCE.

A aprovação de medições usa segregação de funções.

## English summary

Everything is a draft: the software does not sign or file anything, and legal citations are checked against the official source. Features follow the procurement cycle.

**Planning.** Annual procurement plan by fiscal year, with PCA import from PNCP, calculated item risk class and a versioned risk report.

**Preparatory phase.** Draft preliminary technical study (ETP), terms of reference (TR) and tender notice, exported to Word (ABNT format) and Markdown.

**Tender.** Tender registration through the UI with strict validation, contract generated from the tender, PNCP reconciliation and risk signals in RadarCompras.

**Contract and oversight (Fiscalize).** Contracts and items, oversight teams with a draft designation order, draft contract, budget spreadsheet (CSV) with ABC curve, measurements with per-item balance and deductions, provisional and definitive receipt drafts, geolocated occurrences, SHA-256 evidence and a works map. It also drafts the monthly oversight report and the notice to the contractor. Contract management includes guarantees with expiry alerts, performance measurement (IMR) with suggested deductions, a 5×5 execution risk matrix, a physical and financial schedule with a planned versus actual S-curve, a works diary with a monthly summary, and a contract closeout checklist. Controls include the cap on additions and reductions per amendment (art. 125), support for extending continuous contracts (arts. 106 and 107), and a check of sanction proportionality and defense deadlines (arts. 156 and 157). A contract timeline and a PDF dossier for the Court of Accounts are included.

**Control and management.** Procurement cycle dashboard, alerts center, unified deadline calendar with .ics export and per-body holidays, global search, supplier concentration (HHI) and performance indicators, monthly management report in Word, CSV export protected against formula injection, and follow-up of audit-body determinations.

[Demonstração online com dados fictícios](https://leandro2025-oficial.github.io/leandrosantoslicitacoes/ls-agi/demo/fiscalize/) · [Página do produto na LS AGI Brasil](https://leandro2025-oficial.github.io/leandrosantoslicitacoes/ls-agi/produtos/fiscalize.html)

## Telas

<img src="docs/imagens/contratos.png" alt="Lista de contratos do órgão no módulo Fiscalize, com dados de demonstração" width="100%">
<sub>Contratos do órgão, com dados de demonstração.</sub>

<img src="docs/imagens/login.png" alt="Tela de entrada do CicloGov" width="100%">

## Início rápido

Pré-requisitos de execução incluem Node.js 20+, pnpm 9+ e PostgreSQL 16 (ou Docker).

```sh
git clone https://github.com/LEANDRO2025-OFICIAL/fiscalize.git
cd fiscalize
pnpm install
cp .env.example .env   # configure DATABASE_URL, DIRECT_DATABASE_URL e AUTH_SECRET
pnpm db:migrate && pnpm db:seed   # cria os usuários de demonstração
pnpm dev   # http://localhost:3000
```

Para iniciar com Docker, execute o comando abaixo.

```sh
docker compose up -d
```

## Testes

```sh
pnpm test          # testes com Vitest
pnpm typecheck     # checagem de tipos com TypeScript
pnpm build         # build de produção
pnpm test:e2e      # testes de ponta a ponta com Playwright
```

## Arquitetura

O monorepo usa pnpm workspaces.
- `apps/web`: aplicação web em Next.js 16 (App Router)
- `packages/db`: schema do Drizzle ORM, migrações e RLS
- `packages/domain`: regras de negócio
- `packages/audit`: SHA-256, JSON canônico e eventos de auditoria encadeados por hash
- `e2e`: testes de ponta a ponta com Playwright
- `docs`: documentação e vitrine do GitHub Pages

## Como contribuir

O projeto aceita pull requests e segue o desenvolvimento orientado a testes (TDD). Consulte o [guia de contribuição](./CONTRIBUTING.md).

## Segurança

Consulte a política de segurança e o processo de divulgação responsável em [SECURITY.md](./SECURITY.md).

## Licença

O projeto usa a [licença MIT](./LICENSE).

## Mantenedor

Leandro Santos, [LEANDRO2025-OFICIAL](https://github.com/LEANDRO2025-OFICIAL), lslicitacoes22@gmail.com

O CicloGov faz parte da iniciativa **LS AGI Brasil** de ferramentas abertas para contratações públicas.
