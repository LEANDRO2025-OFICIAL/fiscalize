# CicloGov

[![CI](https://github.com/LEANDRO2025-OFICIAL/fiscalize/actions/workflows/ci.yml/badge.svg)](https://github.com/LEANDRO2025-OFICIAL/fiscalize/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)
[![Node.js 20+](https://img.shields.io/badge/node-20+-green.svg)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-blue.svg)](https://www.typescriptlang.org/)

O CicloGov é uma suíte de código aberto para órgãos públicos gerenciarem o ciclo das contratações públicas sob a Lei nº 14.133/2021. O Fiscalize é o módulo de contratos e medições da suíte.

- **Planejamento** — cadastro de licitações e consulta a sinais de risco no RadarCompras.
- **Contratos (Fiscalize)** — cadastro de contratos e itens, designação de fiscais, medições com saldo por item, glosas, recebimentos, registro de ocorrências com foto e geolocalização e mapa de obras. O módulo reúne evidências com SHA-256 e gera o dossiê em PDF para o Tribunal de Contas. O modo Empresa permite ao fornecedor consultar os próprios contratos.
- **Determinações** — atalhos para checklists, trilha de auditoria e monitoramento no menu do órgão. O pacote de domínio inclui o MonitorTCE, com extração de itens de deliberações, cálculo de prazos e planos de ação.
- **PNCP** — consulta e importação de contratos públicos do órgão a partir do Portal Nacional de Contratações Públicas.

A suíte usa segregação de funções na aprovação de medições e isolamento de dados por órgão com Row-Level Security (RLS) no PostgreSQL.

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
- `apps/web` — aplicação web em Next.js 16 (App Router)
- `packages/db` — schema do Drizzle ORM, migrações e RLS
- `packages/domain` — regras de negócio
- `packages/audit` — SHA-256, JSON canônico e eventos de auditoria encadeados por hash
- `e2e` — testes de ponta a ponta com Playwright
- `docs` — documentação e vitrine do GitHub Pages

## Como contribuir

O projeto aceita pull requests e segue o desenvolvimento orientado a testes (TDD). Consulte o [guia de contribuição](./CONTRIBUTING.md).

## Segurança

Consulte a política de segurança e o processo de divulgação responsável em [SECURITY.md](./SECURITY.md).

## Licença

O projeto usa a [licença MIT](./LICENSE).

## Mantenedor

Leandro Santos — [LEANDRO2025-OFICIAL](https://github.com/LEANDRO2025-OFICIAL) — lslicitacoes22@gmail.com

O CicloGov faz parte da iniciativa **LS AGI Brasil** de ferramentas abertas para contratações públicas.
