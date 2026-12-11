# Teste de fumaça

O teste usa o Chromium da versão de Playwright fixada no lockfile e a aplicação compilada para produção. Ele consulta os registros fictícios do seed sem alterá-los. O login cria a sessão e o evento de auditoria usuais.

## Rodar localmente

Use Node.js 22 e um Postgres descartável. O exemplo usa o Postgres 16 do Compose, na porta 5432, e deixa a porta 3000 livre para o Playwright iniciar o Next. Execute na raiz do repositório, em um shell sem credenciais de produção ou arquivo `.env` com acesso a serviços externos.

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm --filter e2e exec playwright install chromium

export POSTGRES_PASSWORD="$(openssl rand -hex 24)"
export APP_DB_PASSWORD="$(openssl rand -hex 24)"
export SENHA_DEMO="$(openssl rand -hex 24)"
export AUTH_SECRET="$(openssl rand -hex 32)"
export DIRECT_DATABASE_URL="postgres://postgres:$POSTGRES_PASSWORD@127.0.0.1:5432/contratacao"
export DATABASE_URL="postgres://fiscalize_app:$APP_DB_PASSWORD@127.0.0.1:5432/contratacao"

docker compose up -d --wait postgres
MIGRATE_DB_NAME=contratacao pnpm db:migrate
pnpm db:app-role
NODE_ENV=development pnpm db:seed

export S3_ENDPOINT=http://127.0.0.1:9000
export S3_ACCESS_KEY_ID="$(openssl rand -hex 24)"
export S3_SECRET_ACCESS_KEY="$(openssl rand -hex 24)"

pnpm --filter @contratacao/web build
pnpm --filter e2e exec playwright test --config playwright.fumaca.config.ts --trace off
```

As variáveis de S3 são exigidas pelo Next em produção. O teste usa apenas o banco e dispensa um servidor S3. No Linux, se faltarem bibliotecas para o Chromium, instale o navegador com `playwright install --with-deps chromium`.

Para investigar uma falha, repita apenas os casos reprovados com o comando abaixo. O Playwright guarda em `e2e/test-results/` os traces dos casos que voltarem a falhar.

```bash
pnpm --filter e2e exec playwright test --config playwright.fumaca.config.ts --last-failed --trace retain-on-failure
```
