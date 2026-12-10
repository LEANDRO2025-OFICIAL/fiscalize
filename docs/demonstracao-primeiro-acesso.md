# Primeiro acesso e dados de demonstração do CicloGov

Este roteiro põe no banco da Vercel um órgão fictício completo, para mostrar o ciclo da contratação de ponta a ponta. Todos os nomes, números, CNPJs e determinações são inventados e marcados como exemplo. Nenhum órgão, município, processo ou pessoa real aparece nos dados.

**O que o seed cria.** Um órgão fictício ("Secretaria Municipal de Obras", CNPJ 00.000.000/0001-01), uma empresa fornecedora fictícia, cinco usuários (administrador, fiscal, controlador, leitor e fornecedor, todos em `@exemplo.gov.br` ou `@fornecedor.com.br`), seis contratos com itens, medições, glosas, recebimentos e evidências, e o ciclo de 2027: PCA com cinco itens classificados pela matriz de risco, fase preparatória do item de informática com DFD e onze cotações (inclusive uma discrepante e uma vencida, para mostrar o descarte), um pregão de exemplo aberto e quatro determinações de controle (uma vencida, uma em tratativa, uma reincidente e uma atendida). O seed é idempotente: rodar de novo não duplica nada.

**Quem define a senha.** A senha dos usuários de demonstração é escolhida pelo Leo e nunca vai para o repositório nem para o chat. Fora do ambiente de desenvolvimento o seed se recusa a rodar sem `SENHA_DEMO` e, em produção, sem `SEED_PERMITIR_PRODUCAO=1`.

**Passo 1, no PC.** Abrir um terminal na pasta do repositório `fiscalize` atualizado (`git pull`) e rodar `corepack enable` e `pnpm install --frozen-lockfile`.

**Passo 2, variáveis só na sessão do terminal.** No PowerShell, definir `$env:DIRECT_DATABASE_URL` com a URL da role dona do banco Neon do CicloGov (a mesma usada pelo `db:migrate` na Vercel, não a da role `fiscalize_app`), `$env:SENHA_DEMO` com a senha escolhida (mínimo de 12 caracteres, com letras, números e símbolo), `$env:SEED_PERMITIR_PRODUCAO="1"` e `$env:NODE_ENV="production"`. Para as evidências irem ao armazenamento S3 já configurado, definir também `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID` e `S3_SECRET_ACCESS_KEY` com os mesmos valores da Vercel. Fechar o terminal ao terminar apaga tudo.

**Passo 3, rodar.** `pnpm db:seed`. A saída termina com "ciclo de demonstração populado: 2027" e "seed concluido".

**Passo 4, conferir.** Entrar em fiscalize-sepia.vercel.app com `admin@exemplo.gov.br` e a senha escolhida. Em Planejamento aparece o exercício 2027; em Fase preparatória, o processo de informática; em Licitações, o pregão de exemplo; em Determinações, as quatro recomendações.

**Roteiro de apresentação (cerca de 5 minutos).** Abrir Planejamento e mostrar o PCA com a matriz de risco (dois itens em risco alto). Abrir a Fase preparatória do item de informática: o DFD já está salvo; clicar em analisar a pesquisa de preços e mostrar a mediana por item, o descarte da cotação discrepante e da vencida e o valor total estimado. Preencher os campos do ETP (os incisos obrigatórios do art. 18, §1º, I, IV, VI, VIII e XIII, e justificar os demais), gerar a minuta do ETP, depois a do TR, e baixar. Mostrar que todo documento sai como minuta, com aviso de conferência e assinatura pelo responsável. Vincular a licitação, abrir Contratos, Medições (glosa com motivo) e a Trilha de auditoria com hash encadeado. Fechar em Determinações, com a vencida em destaque.

**Para apagar a demonstração.** Os dados ficam num órgão próprio; para um cliente real, criar outro órgão. Não rodar o seed no banco de um cliente.
