# AGENTS.md

Este arquivo orienta agentes de IA (Claude Code e outros) que trabalham neste repositório.

## Contexto do projeto

Projeto de aprendizado: extrair as oportunidades internacionais de graduação da UFSC
(https://oportunidadesinternacionais.ufsc.br/tag/graduacao/) e exibi-las numa página simples. A ingestão também coleta
https://sinter.ufsc.br (só o que serve à graduação chega ao público) e a lista de universidades conveniadas. O dono do repositório é
também o cliente, trabalha em sprints de 2 semanas e está aprendendo backend, engenharia de dados e engenharia de IA.

- **Papel do agente:** mentor de arquitetura, tecnologias e testes. Explique o porquê das decisões e os trade-offs,
  e apresente uma recomendação quando houver escolha a fazer. Quando um tema gerar dúvida, aponte a teoria por trás.
- **Escopo: "uma parede por vez".** Trabalhe só no módulo `oportunidades`. Não crie estrutura para outros módulos ou
  fontes além das já pedidas (hoje: o site de oportunidades e o site principal da SINTER) nem para IA antes de ela ser pedida.
- **Planejamento:** issues no GitHub, uma por área (Backend #1, Data Engineering #2, IA #3, Frontend #4).
- **Idioma do código:** identificadores em **inglês** (funções, variáveis, tipos, propriedades: `fetchTagPosts`,
  `publishedAt`), exceto termos do domínio da SINTER, que ficam em português (`Oportunidade`, `listOportunidades`).
  Mensagens para humanos (erros, logs) em português. O **banco é todo em português** (tabelas, colunas,
  valores de enum): o esquema mapeia cada propriedade para a coluna, como `title: text('titulo')`.
- **Sem comentários no código.** Eles poluem o arquivo e dificultam enxergar o que foi feito. O código se explica por
  nomes claros e funções pequenas; o porquê das decisões vai na conversa, na mensagem de commit sugerida ou neste
  arquivo.
- **Commits:** o dono do repositório faz os próprios commits. Não rode `git commit`; ao terminar uma tarefa, sugira a
  mensagem no padrão Conventional Commits em português (`feat(backend): ...`, `chore(frontend): ...`).

## Estrutura

Dois projetos npm independentes, sem workspace na raiz:

- `backend/`: Express 5 + TypeScript + PostgreSQL (Drizzle ORM)
- `frontend/`: Next.js 16 (App Router) + React 19 + Tailwind. **Leia `frontend/AGENTS.md`**: esta versão do Next tem
  APIs diferentes das que você conhece, e a documentação dela fica em `frontend/node_modules/next/dist/docs/`.

## Comandos

`make` na raiz sobe o desenvolvimento inteiro com um comando: os Postgres, a API, o agendador e o frontend, com
reload. O `Makefile` tem só esse alvo, de propósito: para rodar uma parte só, use o `npm run` de cada projeto. Ele
usa tab na indentação, não espaços.

Projeto inteiro em Docker, em modo produção e sem reload, a partir da raiz: `docker compose up --build`.
O `.env` da raiz precisa de `MCP_PUBLIC_URL` e `SIA_LEITURA_PASSWORD`.
Ele sobe o Postgres, aplica as migrations (serviço `migrate`, via `src/migrate.ts`), a API (3333), o frontend (3000, build
`standalone` do Next) e o agendador da ingestão (serviço `scheduler`; intervalo em `INGEST_INTERVAL_MINUTES`, padrão 60). O `compose.yaml` da raiz inclui o `backend/compose.yaml`, então usa o mesmo banco e volume
do desenvolvimento. Não rode junto com o `npm run dev`: as portas 3000 e 3333 conflitam.

**Produção:** front e API na Vercel (um projeto para cada pasta, com as funções em São Paulo, `gru1`, pelo `vercel.json`
de cada pasta, perto do banco: o padrão da Vercel é `iad1`, nos EUA, e cada consulta cruzaria o continente), banco no Supabase e ingestão no GitHub Actions
(`.github/workflows/ingestao.yml`: todo dia às 06:00 de Brasília e pelo botão *Run workflow*). O workflow aplica as
migrations e roda a ingestão com os secrets `DATABASE_URL` (escrita, session pooler, porta 5432) e
`READONLY_DATABASE_URL` (dá login ao `sia_leitura`); a opção `importar_fichas` carrega as fichas do eval, só na
primeira carga. Depois, lê com a IA as publicações novas (Claude Haiku 5.5, configurado no
próprio workflow; o único secret é `AI_API_KEY`, e sem ele só refaz as ligações) e atualiza as universidades conveniadas. Na Vercel, a API conecta só como `sia_leitura` (transaction pooler, porta 6543): nada público tem
credencial de escrita. Pelo pooler, o usuário vem como `papel.id-do-projeto` (`sia_leitura.btfz...`); o
`enableReadOnlyLogin` usa só a parte antes do ponto. GitHub Actions e Vercel só falam IPv4: use sempre as URLs do pooler,
nunca a conexão direta `db.<id>.supabase.co`.

Backend (`cd backend`), com o Postgres em Docker:

```bash
cp .env.example .env      # primeira vez
npm run db:up             # sobe os Postgres de dev (5433) e de teste (5435) e espera ficarem saudáveis
npm run dev               # API em http://localhost:3333, com reload
npm run ingest            # roda o job de ingestão uma vez (grava no banco de dev)
npm run schedule          # roda a ingestão agora e de novo a cada INGEST_INTERVAL_MINUTES (aceita fração: 0.1 = 6 s)
npm run ingest:universidades # busca as universidades conveniadas da SINTER e substitui a lista
npm run ingest:sinter-instagram # lê o Instagram da SINTER com a IA e grava o que for oportunidade nova (SINTER_INSTAGRAM_DRY_RUN=true só mostra)
npm run reprocess         # reconstrói a camada limpa a partir do bruto, sem acessar a UFSC
npm run import-details -- evals/oportunidades/fichas-haiku-v1.jsonl --model claude-haiku-5-5 --version v1   # carrega fichas
npm run extract-fichas    # lê com a IA as publicações sem ficha v2 atual (AI_* no .env; no máximo FICHAS_LIMIT, padrão 50)
FICHAS_IDS=12,34 npm run extract-fichas  # relê só esses ids internos, mesmo já lidos, sem o FICHAS_LIMIT (no workflow, o campo reler_fichas faz só isso)
npm run publish:instagram # publica no @sia.ufsc de verdade; só o GitHub Actions deve rodar
npm run fichas:export -- <pasta>                       # escreve as publicações pendentes em lotes, para uma IA sem API
npm run fichas:import -- <pasta> --model <modelo>      # valida e grava as respostas dos lotes (--replace regrava as já feitas)
npm run fichas:dump -- <arquivo.jsonl>                 # salva as fichas v2 do banco num arquivo
npm run fichas:load -- <arquivo.jsonl>                 # carrega esse arquivo em outro banco
npm run eval:fichas       # compara a extração com o gabarito (evals/oportunidades/README-v2.md); gasta a chave de API
npm run check:production  # confere site, API, agenda e MCP no ar (CHECK_API_URL e CHECK_SITE_URL)
npm run db:readonly-login # dá login ao sia_leitura com a senha do READONLY_DATABASE_URL (rode após mudar a senha)
npm run mcp               # servidor MCP local (stdio, SQL livre) que o cliente de IA inicia; não rode à mão
npm run typecheck         # tsc (não há etapa de build)
npm test                  # todos os testes (node:test), sem rede; precisa do db:up
npm run test:watch        # roda de novo a cada mudança
node --env-file=.env.test --test tests/modules/oportunidades/oportunidades.source.test.ts   # um arquivo
node --env-file=.env.test --test --test-name-pattern="datas" 'tests/**/*.test.ts'           # por nome
npm run db:generate       # gera migration SQL a partir dos *.schema.ts
npm run db:migrate        # aplica as migrations pendentes
npm run db:studio         # interface web para ver os dados
```

Frontend (`cd frontend`): `npm run dev` (http://localhost:3000), `npm run build`, `npm run lint`.
O front lê `API_URL` e `MCP_PUBLIC_URL` do `frontend/.env.local` (modelo em `.env.example`).

## Testes

Os testes existem para **acelerar o desenvolvimento**, não para cumprir tabela. Rode `npm test` depois de cada mudança,
em vez de escrever scripts de verificação descartáveis.

- **Test runner nativo do Node (`node:test` + `node:assert/strict`)**, sem dependências: roda `.ts` direto, como o resto
  do backend.
- **Testes ficam em `backend/tests/`, fora do `src/`,** espelhando a estrutura do código: o teste de
  `src/modules/oportunidades/oportunidades.source.ts` é `tests/modules/oportunidades/oportunidades.source.test.ts`.
  Não coloque arquivos de teste nem dados de teste dentro de `src/`.
- **Teste comportamento, não implementação.** Se um refactor que não muda o comportamento quebra um teste, o teste está
  errado. Não escreva testes para código trivial nem monte mocks elaborados.
- **Funções puras → teste unitário. Ingestão → teste de integração com Postgres real** (sem mock de banco): é ali que
  estão o upsert, as restrições CHECK e a transação.
- **Banco dos testes:** o container `postgres-test` (porta 5435, banco `sia_test`, dados em memória), configurado em
  `backend/.env.test`, que é versionado. Todo teste com banco chama `useTestDatabase()` (`tests/support/`): aplica as
  migrations, limpa as tabelas com `truncate` antes de cada teste e se recusa a rodar fora do `sia_test`.
- **Os arquivos rodam um de cada vez (`--test-concurrency=1`):** os que usam banco limpam as mesmas tabelas, e em
  paralelo um apagaria os dados do outro. Cada arquivo com banco custa cerca de 1,3 s (carregar Drizzle e `pg`), então
  arquivos de teste sem banco não devem importar nada que chegue em `shared/db.ts`.
- **Para popular o banco num teste, use `ingestWith()`** (`oportunidades.seed.ts`): roda a ingestão de verdade com o
  WordPress simulado. Testes de rota sobem o `app` com `app.listen(0)` (porta livre) e chamam com `fetch`.
- **Nunca acesse a UFSC nos testes.** Use `makeWordPressPost()` (`tests/modules/oportunidades/oportunidades.fixtures.ts`) para montar posts e
  `t.mock.method(globalThis, 'fetch', ...)` para simular a API (exemplo em `oportunidades.source.test.ts`).
- **Tempo nos testes:** use o relógio falso (`t.mock.timers.enable({ apis: ['setTimeout'] })`), nunca a espera real.
  Ele só alcança o `setTimeout` de `node:timers/promises` se o módulo for importado inteiro
  (`import timers from 'node:timers/promises'`), não por desestruturação. `settleWithFakeClock()`
  (`tests/support/fake-clock.ts`) avança o relógio até a promessa terminar.
- **Na ingestão, escreva o teste do comportamento esperado antes da implementação** e confirme que ele falha.
- **Nunca altere nem apague um teste existente só para fazê-lo passar** sem avisar explicitamente o dono do repositório
  e explicar o porquê. Um teste falhando é informação, não obstáculo.

## Arquitetura

### Módulos por funcionalidade (backend e frontend)

O código é organizado por assunto em `src/modules/<modulo>/`, não por camada técnica:

- O **`index.ts` de cada módulo é a fronteira:** quem está fora do módulo importa só dele, nunca dos arquivos internos.
- Arquivos seguem `<modulo>.<papel>.ts` (`oportunidades.service.ts`); componentes React não seguem esse padrão.
- `src/shared/` é só para o que dois ou mais módulos usam de fato (config, banco, tratamento de erro HTTP).
- No frontend, `src/app/` contém só as rotas (exigência do Next). As páginas são finas e importam de `@/modules/...`.
- O tipo `Oportunidade` está **duplicado** em `backend/.../oportunidades.types.ts` e `frontend/.../oportunidades.types.ts`.
  Mantenha os dois iguais.

### Camadas dentro de um módulo do backend

Dois caminhos, com dependências num sentido só:

```
leitura (API):  routes → service → repository → banco
escrita (job):  ingestion → source / transform → banco
replay (job):   reprocessing → bruto → transform → banco
```

- **routes:** HTTP. O Express 5 encaminha erros de handlers async ao `errorHandler` sem precisar de try/catch.
- **service:** regra de negócio. Converte o que o repository devolve no formato da API (`Oportunidade`).
- **repository:** o único que consulta o banco para a API. Lê só a view `oportunidades_ia` (o ouro), que já esconde
  os removidos e dá a publicação como dia em Brasília; ele define a ordem. Filtros, contagens e paginação entram aqui.
- **source (o E do ETL):** gateway para o sistema externo (a API REST do WordPress da UFSC e da SINTER). Devolve os posts **crus**
  (`WordPressPost`) e o total informado pela API, sem transformar nada. Cada requisição (pedido **e** leitura do JSON)
  passa pela `retry` (`shared/retry.ts`): até 3 tentativas, backoff exponencial com jitter e `Retry-After` obedecido
  até 30 s. Só repete o que pode passar sozinho (rede, timeout, 5xx, 429); cada nova tentativa vira um `console.warn`.
  Falhas longas ficam para a próxima execução do agendador.
- **transform (o T):** funções puras que convertem um post cru em `CleanOportunidade`. Junto com o source, são os
  únicos arquivos que conhecem o formato do WordPress.
- **ingestion (o L):** o job que orquestra source → transform → banco. O ponto de entrada é `src/ingest.ts`.

### Pipeline ETL (issue #2)

O job `npm run ingest` (`oportunidades.ingestion.ts`) coleta duas origens (enum `origem_publicacao`): `oportunidades`
(os posts da tag `graduacao`) e `sinter` (todos os posts de https://sinter.ufsc.br desde 2025-01-01 mais as páginas
fixas listadas em `oportunidades.source.ts`; posts e páginas dividem a mesma numeração no WordPress). Ele alimenta três tabelas, declaradas em
`modules/oportunidades/oportunidades.schema.ts`:

- `oportunidades_ingestoes`: uma linha por execução, com status (enum), contagens e `coleta_completa`.
- `oportunidades_bruto`: o último JSON de cada post, com hash. O `id` é interno (identity a partir de 10001; as
  linhas anteriores à SINTER ficaram com `id` igual ao número do post) e é a ele que as outras tabelas se referem.
  O número do post no site é o `wp_id`, único por `origem`. Guarda o JSON inteiro para que novos
  campos (texto limpo, tags) possam ser derivados depois sem baixar tudo de novo.
- `oportunidades`: a camada limpa, com `removida_em` como soft delete. Guarda o conteúdo duas vezes: `conteudo_html` (para a página)
  e `conteudo_texto`, o mesmo conteúdo em Markdown gerado pelo transform com o Turndown (para a IA: mantém links, listas
  e títulos e descarta estilos e entidades, com cerca de um terço a menos de caracteres). Depois de uma migration que
  cria coluna derivada do bruto, rode `npm run reprocess` para preencher as linhas antigas.

Como uma execução funciona:

1. Cria a linha da execução (`em_andamento`) e busca os posts de todas as origens e os PDFs dos editais **fora** de
   transação (é rede). Tudo ou nada: se uma origem ou a leitura de um documento falha depois das retentativas, nada é
   gravado (decisão do dono: falha passageira aborta a execução).
2. Remove ids repetidos entre páginas, por origem. Falha sem alterar nada se nenhuma origem trouxe posts, ou se uma
   origem com publicações vigentes no banco voltou vazia.
3. **Numa transação:** compara o hash de cada post com o do bruto e grava só o que é novo ou mudou (upsert em lote,
   `atualizado_em = now()`). Se todas as origens vieram completas (posts únicos ≥ `X-WP-Total`), marca `removida_em`
   nos vigentes que não vieram, comparando o `wp_id` só dentro da mesma origem. Um removido que reaparece volta a ficar vigente e conta como atualizado. Grava o
   `sucesso` com as contagens.
4. Se algo falha, a transação é desfeita e a execução é marcada como `falha`, fora dela.

O hash é do post como veio da API; nunca o recalcule a partir do `payload` salvo, porque o jsonb reordena as chaves.

O agendamento é um processo Node (`src/schedule.ts` + `shared/run-periodically.ts`), não o cron do sistema: roda uma vez
ao subir e depois espera o intervalo **contado a partir do fim** de cada execução, então nunca sobrepõe. Uma falha é
logada e não para o agendador. No SIGTERM, espera a execução em andamento terminar (no Docker, o `scheduler` tem
`stop_grace_period: 1m`, porque com as retentativas uma execução pode passar dos 10 s padrão antes do SIGKILL). Teste com `mock.timers` do
`node:test`, nunca esperando o relógio.

O `npm run reprocess` (`oportunidades.reprocessing.ts`) reconstrói `oportunidades` a partir dos payloads do bruto,
sem rede. Rode depois de mudar o transform ou se a camada limpa for apagada: a ingestão compara só o hash do bruto e
não percebe nenhum dos dois casos. Grava só o que falta ou mudou (o `atualizado_em` das outras linhas fica intacto),
preserva `removida_em` (um post sem linha na limpa volta vigente, e a próxima ingestão completa marca a remoção de
novo) e registra cada execução em `oportunidades_reprocessamentos`, separada das ingestões porque não é uma coleta.

**Instagram da SINTER** (`oportunidades.sinter-instagram.ts`): lê os 30 posts mais recentes do @sinterufsc, e a IA
decide, por legenda e arte, se cada um é oportunidade e se já está no banco. O novo entra no bruto com a origem
`instagram`, num payload igual ao do WordPress (`wp_id` é o id em `oportunidades_sinter_instagram`), ligado à última
ingestão com sucesso; a ficha sai do `extract-fichas`. A ingestão do WordPress só coleta `COLLECTED_SOURCES`, então não
remove essas publicações. `oportunidades_sinter_instagram` é a memória dos posts analisados, para não pagar a IA duas
vezes. Se o site publica depois o mesmo, a do Instagram é marcada como removida (`comparada_ate` evita repetir a
comparação). Por enquanto, o passo do workflow só roda
como simulação (`simular_instagram`), que não grava nada: ao ligar de vez, tire `inputs.simular_instagram` da condição
dele e mude `SHOW_INSTAGRAM` em `frontend/.../oportunidades.sources.ts`.

`oportunidades_documentos` guarda o texto dos PDFs, um por `url`: `disponivel` exige texto e hash, `indisponivel` exige
o `motivo`. `oportunidades_documentos_vinculos` liga publicação e documento, com o texto do link. Quem preenche é a
ingestão (`oportunidades.documents-ingestion.ts`), com no máximo 6 leituras ao mesmo tempo: lê o que ainda não está
guardado, os indisponíveis e os documentos de publicações dos últimos 6 meses (para perceber edital trocado). Um
documento que já estava disponível e hoje falha de vez mantém o texto. **Publicação de resultado (`isResultPost` no
título) e link cujo texto anuncia resultado nunca são baixados:** os PDFs têm nomes de estudantes.
`oportunidades.eh_resultado` guarda a marca, corrigida a cada ingestão e reprocessamento.

`oportunidades_fichas` guarda a ficha extraída por IA de cada post (chave `oportunidade_id`, o id interno). A v2 tem
todos os campos de `oportunidades.ficha.ts`; `saveFicha`, `findPendingFichas` e `savePrincipals` ficam em
`oportunidades.fichas-store.ts`. Ela fica separada da camada limpa porque é cara de refazer e pode falhar. Só a mais
recente fica. `versao_ficha` e `hash_fontes` (hash do bruto + hashes dos documentos disponíveis) dizem se ela está
desatualizada. As fichas v1 (JSONL, `npm run import-details`, validadas por `parseDetails`; o JSONL traz o número do
post da origem `oportunidades`) continuam valendo para país, prazo, bolsa e público, mas contam como não processadas
(`tipo_publicacao` nulo), e a importação nunca sobrescreve uma v2.

**Quem escreve as fichas v2:** o `extract-fichas` lê as publicações pendentes com qualquer provedor no formato "chat
completions" da OpenAI (`shared/ai-client.ts`, variáveis `AI_*`), valida a resposta e refaz as ligações entre
publicações. Sem `AI_API_KEY`, só refaz as ligações. O acervo antigo foi lido por subagentes Haiku, com
`fichas:export` e `fichas:import`, para a chave de API pagar só as publicações novas. As fichas vão de um banco para
outro por `fichas:dump` e `fichas:load`, que identificam a publicação por origem e número do post, porque o id interno
muda de um banco para outro. As regras de cada campo ficam no prompt (`oportunidades.extraction.ts`) e em
`evals/oportunidades/README-v2.md`: mude os dois juntos. Esses scripts importam direto dos arquivos internos do módulo,
outra exceção à regra do `index.ts`.

Para reler publicações já lidas (o prompt mudou, a IA errou), o campo `reler_fichas` do workflow recebe os ids internos
(`FICHAS_IDS`) e só relê essas fichas. As categorias (`tipo`) são `intercambio` (experiência em outro país ou com
instituição de fora, também online), `auxilios` (só paga um valor a quem continua estudando na UFSC),
`cursos_descontos` e `eventos_premios`. `intercambio` com país só `BR` e presencial é questionado uma vez: se a IA mantiver,
a ficha é aceita (há atividades de instituições de fora no Brasil).

`oportunidades.principal_id` liga uma retificação ou republicação à publicação principal (nulo: é a principal).

**Instagram (@sia.ufsc):** depois de ler as fichas (os dois passos rodam mesmo se a coleta da UFSC falhar, com o que já
está no banco), o workflow roda `src/publish-instagram.ts`, que publica até
`INSTAGRAM_DAILY_LIMIT` oportunidades por dia: as do ouro com ficha, ainda em aberto, publicadas desde `INSTAGRAM_SINCE`
e que ainda não saíram, primeiro as de prazo mais próximo. Os primeiros `INSTAGRAM_INITIAL_POSTS` posts do perfil
aceitam publicações de qualquer data, para ele não começar vazio. A imagem é a do site
(`/oportunidades/<id>/instagram.jpg`, em `frontend/.../oportunidades.instagram-image.tsx`), que o Instagram baixa. Na
legenda, a IA escreve só a abertura, e o texto é recusado se tiver número que não está na ficha, emoji, link ou hashtag;
prazo e quem pode vêm da ficha pelo código, e o fim aponta o Instagram oficial da SINTER (@sinterufsc). Sem IA, a abertura é o resumo da ficha.
`oportunidades_instagram` guarda a situação de cada uma e impede post repetido: a linha vira `publicando` **antes** do
pedido, e o pedido de publicar nunca é repetido sozinho. Se a conexão cai nessa hora, ela fica em `publicando`, o
workflow falha e é preciso conferir no perfil. O aplicativo "SIA UFSC" na Meta usa o login unificado (`graph.facebook.com`,
com o id da conta no endereço), e o token, secret `INSTAGRAM_ACCESS_TOKEN`, não vence. **Não rode com o banco de dev:** os ids são outros, e a imagem publicada seria a de outra oportunidade.

Depois dos posts, o mesmo script publica os **stories de aviso de prazo** (`oportunidades.instagram-stories.ts`): um
quando faltam 3 dias (ou 2, se a execução anterior não rodou) e outro na véspera, juntando num só as que fecham no
mesmo dia. `oportunidades_instagram_avisos` guarda o que já saiu, por prazo e antecedência. A imagem é
`/instagram/story.jpg?ids=1,2` do site, que conta os dias na hora e recusa ids com prazos diferentes ou já vencidos. A
API da Meta não aceita adesivo de link. O campo `stories` do workflow posta na hora um story de cada id e pula o resto.

**Universidades conveniadas** (`modules/universidades/`): `npm run ingest:universidades` busca as páginas da SINTER e
substitui `universidades_convenios` numa transação; recusa se vier menos da metade do que já existe. É um job separado
para uma falha nele não derrubar a ingestão das oportunidades: roda no fim do workflow do GitHub Actions, mas não no
agendador local.

**Agendas públicas do Google** (`backend/google-agenda/`): o app do Google Agenda no celular não assina um `.ics`, então
o botão do Google em `/conectar-agenda` adiciona uma agenda do próprio Google, uma para cada opção da página. O dono é
a conta `sia.ufsc@gmail.com`. Quem as preenche é um projeto do Google Apps Script nessa conta ("SIA: sincronizar
agendas"), que de hora em hora lê o `/agenda.ics` do site e grava só o que mudou. Ele apaga todo evento futuro que não
está no site: não crie eventos à mão nessas agendas. Se o site falha ou vem vazio, nada é apagado, e o Google avisa a
conta por e-mail. O código roda no Google, não no Node: depois de mudar `sincronizar.js` ou `appsscript.json`, copie
para o projeto e rode `instalar`. Os ids das agendas estão ali, em `oportunidades.actions.ts` (para o `acompanhar_prazos`
do MCP) e em `frontend/.../oportunidades.alerts.ts`: mude os três juntos. Filtro sem agenda própria (um país, por
exemplo) continua com o `.ics`, que no Google só conecta pelo computador. Trocar um id obriga quem já conectou a conectar de novo.

**Detecção de problemas** (`modules/verificacao/`, `.github/workflows/verificacao.yml`): a cada 6 horas confere, só por
HTTP, o site, a API e o banco, a agenda, o MCP, se há oportunidades em aberto, se acumulam publicações sem ficha, prazos
distantes demais e links de inscrição que sumiram (404/410). Achou problema, o workflow falha e o GitHub avisa por
e-mail. A ingestão que falha avisa do mesmo jeito. Erro de conteúdo vem dos leitores: `frontend/src/shared/feedback.ts`
monta o link do formulário, escondido enquanto `FEEDBACK_FORM_URL` for nulo.

A view `oportunidades_ia` é a **camada semântica para a IA** (o ouro): uma linha por oportunidade, das **três
origens**, com o **id interno** (os posts antigos de `oportunidades` têm id igual ao número do post; os demais, não:
para o endereço, use `link`). Entram as publicações vigentes sem `principal_id` que sejam abertura ou retificação,
mais as ainda não processadas que não sejam resultado; da SINTER (site principal e Instagram), fica de fora o que tem `publico` sem `graduacao`.
`prazo`, `prazo_trecho` e `abre_em` vêm da publicação do grupo com prazo (a retificação vence; depois, a mais
recente), `fontes` reúne publicações e editais do grupo, e o resto vem da principal. `tipo` é a aba
(`nao_processadas` enquanto não há ficha v2). `situacao` (`aberta`, `encerrada`, `prazo_nao_informado`, `sem_ficha`)
usa a data de hoje **em Brasília** (`now() at time zone 'America/Sao_Paulo'`, nunca `current_date`, que depende do
fuso da sessão). Há ainda `editais_ia` (texto dos PDFs disponíveis das oportunidades do ouro) e `universidades_ia`
(convênios). A documentação para a IA mora no próprio banco, em `comment on view/column`: o servidor MCP a lê de lá, e
um teste exige descrição em toda coluna. O papel `sia_leitura` só tem `SELECT` nessas três views.
As views, os comentários e o papel estão em migrations escritas à mão (`drizzle-kit generate --custom`), porque o
Drizzle não gera nenhum dos três: ao mudar colunas que uma view usa, recrie-a numa nova migration manual. Papéis valem
para o servidor Postgres inteiro, não para um banco: por isso a criação é condicional (`if not exists`).
No Supabase, a migration 0007 tira de `anon`, `authenticated` e `service_role` os acessos que o Supabase dá
automaticamente a tudo no `public` (sem isso, as tabelas ficariam abertas pela Data API); ela só age se o papel `anon`
existir, então no Postgres local não faz nada. A 0010 faz o mesmo com o que criou depois.

O **servidor MCP** (`src/mcp.ts` + `oportunidades.mcp.ts`) oferece uma ferramenta, `consultar(sql)`, sobre essa view.
Defesa em profundidade, cada camada com teste: conexão própria como `sia_leitura` (`READONLY_DATABASE_URL`, pool de 2,
`connection limit 10`, dividido com a API em produção), transação `read only`, `statement_timeout` renovado a cada chamada, protocolo estendido do Postgres
(`queryMode: 'extended'`, que recusa vários comandos numa string só) e corte da resposta em linhas e caracteres. A
descrição da ferramenta é montada dos comentários da view. Datas saem como texto (o `pg` as converteria para `Date` no
fuso local). Transporte stdio: o **stdout é o canal do protocolo**, então o servidor só escreve logs com `console.error`.
**Exceção à regra do `index.ts`:** `src/mcp.ts` importa direto de `oportunidades.mcp.ts`, porque o `index.ts` carrega
`shared/db.ts` e o processo do MCP não deve ter a conexão com permissão total; um teste garante que o módulo carrega
sem `DATABASE_URL`. Os testes usam o `READONLY_DATABASE_URL` do `.env.test` e o `InMemoryTransport` do SDK.

O **MCP remoto** (`oportunidades.mcp-remote.ts`, montado por `src/remote-mcp.ts`) é o que o público conecta, pela
página `/conectar-ia`. Ele roda **dentro da API, em `/mcp`** (`src/app.ts`, o mesmo Express que a Vercel publica pelo
`export default`). A checagem de Host e o rate limit valem só para `/mcp`, e ele é montado antes do `express.json()`,
que consumiria o corpo do pedido. Ele **não aceita SQL de fora**: cada ferramenta tem a
sua consulta fixa e parametrizada (`oportunidades.catalog.ts`) sobre as views do ouro, com o `sia_leitura`, num pool
próprio de 3 conexões. Não há cópia dos dados em memória, só dos comentários das colunas. O papel tem no banco
`statement_timeout` de 5 s e transações só de leitura (migration 0012). Uma falha do banco vira uma mensagem genérica, e
o erro real vai para o log. Sete ferramentas. Quatro leem: `listar_oportunidades` (o índice
em tabela compacta, `colunas` + linhas, sem link e sem texto, com filtros opcionais, 100 por página; por padrão só as
abertas e as sem prazo publicadas há no máximo 6 meses, a regra do "Em aberto" do site, com as demais contadas em
`ocultas` e visíveis com `incluir_passadas`), `ler_oportunidade` (ficha, texto,
fontes, link e edições anteriores de até 10 ids), `ler_edital` (o texto de um PDF, em partes) e `listar_universidades`
(os convênios). Três **montam links e não executam nada** (`oportunidades.actions.ts`), porque o servidor é público e
sem login: `salvar_na_agenda` (evento preenchido no Google Agenda, com etapas de preparo), `preparar_email` (o
destinatário é sempre o contato da ficha, nunca um escolhido pela IA) e `acompanhar_prazos` (assinatura da agenda com
filtros; o endereço da API vem do `Host` do pedido, já validado). O `id` é o interno da view, não o número do post no site: o endereço é o da coluna `link` (não há link
curto `?p=`). Na frente: validação do `Host`
(`MCP_ALLOWED_HOSTS`, contra DNS rebinding) e rate limit por IP (`MCP_REQUESTS_PER_MINUTE`; atrás de proxy, ajuste
`MCP_TRUST_PROXY` para o número de proxies, senão todos os pedidos parecem vir do mesmo IP). Mesma exceção ao
`index.ts` do MCP local. A regra "post antigo sem prazo quase sempre já passou" está no comentário da coluna `situacao`
(migration 0006) e na descrição da ferramenta. O `src/migrate.ts` (serviço `migrate` do Docker) dá login ao
`sia_leitura` quando `READONLY_DATABASE_URL` está definida; o `npm run db:migrate` (drizzle-kit) não faz isso.

A API lê só da view `oportunidades_ia`, então em produção conecta como `sia_leitura`. São três rotas de dados e duas de agenda:

- `GET /oportunidades`: os cards, paginados, sem a coluna `texto`. Filtros: `tipo` (`intercambio`, o padrão,
  `cursos_descontos`, `eventos_premios`, `auxilios`, `nao_processadas`, ou `tudo`, a aba inicial do site), `situacao` (`em_aberto`; `todas`, o padrão da API), `pais`
  (ISO, `FR`), `bolsa=sim`, `selecao_ufsc=sim`, `idioma` (`ingles`...) e `online=sim`.
- `GET /oportunidades/filtros`: conta cada opção. Cada contagem respeita os **outros** filtros, não o próprio; a das
  abas (`kinds`) respeita só a situação, porque trocar de aba descarta os filtros dela. Todas as chaves vêm sempre,
  mesmo com 0; países e idiomas listam só os que têm alguma oportunidade.
- `GET /oportunidades/:id`: a ficha completa, o link, as fontes e até 5 edições anteriores do mesmo programa (publicadas
  antes, mais recentes primeiro). `404` em JSON se o id não existe ou não é um inteiro do banco.
  `usualOpenings` (no MCP, `costuma_abrir`) estima as épocas em que o programa abre (`oportunidades.openings.ts`): só
  com aberturas em anos diferentes, dos últimos 3 anos, a no máximo 21 dias uma da outra no calendário. Vazio: não dá
  para estimar. Em todo lugar que aparece, diga que é estimativa.
- `GET /oportunidades/agenda.ics` e `/:id/agenda.ics`: os prazos abertos em iCalendar (`oportunidades.calendar.ts`),
  com os filtros da lista (sem `tipo`, todas as abas). Cada um vira "Último dia" e, sete dias antes, "Falta 1 semana":
  um evento à parte porque o Google Agenda ignora alarmes de agendas assinadas.

`em_aberto` é tudo que não está encerrado, **menos** o que não tem prazo (`prazo_nao_informado` ou `sem_ficha`) e foi
publicado há mais de 6 meses (data de Brasília): quase sempre já passou, e continua visível em `todas`. Em `em_aberto`
as abertas vêm primeiro, pelo prazo mais próximo, e depois as sem prazo pela publicação mais recente; em `todas`, só a
publicação mais recente. O site usa `em_aberto` por padrão e guarda os filtros na URL
(`/?situacao=todas&pais=FR&bolsa=sim&pagina=2`). As três rotas respondem com
`Cache-Control: public, s-maxage=3600, stale-while-revalidate=86400`: a CDN da Vercel guarda cada resposta por 1 hora
e a maioria dos pedidos não chega ao banco (só respostas de sucesso; `/health` nunca é cacheado). Sem ingestão,
`GET /oportunidades` responde a página vazia. Rode `npm run ingest` para popular o banco de dev.

## Particularidades que pegam desprevenido

- **O backend roda `.ts` direto no Node (type stripping), sem compilar.** Imports relativos levam a extensão `.ts`, e
  `erasableSyntaxOnly` proíbe sintaxe que precisa de transformação: `enum` do TypeScript, decorators, namespaces e
  parameter properties. Por isso o TypeORM não serve aqui.
- **Drizzle 0.45 (pré-1.0):** toda coluna declara o nome do banco explicitamente, então não se usa a opção `casing`.
  Ao montar SQL cru, `coluna.name` devolve o nome do **TypeScript**, não o do banco: em `excluded.<coluna>` de um
  upsert, escreva o nome do banco. A API `snakeCase.table` que aparece na documentação é da 1.0.
  Fluxo de migration: `db:generate`, revisar o SQL em `backend/drizzle/`, `db:migrate`. Depois de mudar só nomes no
  TypeScript, o `db:generate` deve responder "No schema changes".
- **Postgres na porta 5433 do host (dev) e 5435 (testes).** A 5432 da máquina de desenvolvimento é usada por outro container que não pertence
  a este projeto: não mexa nele. Na imagem do Postgres 18+, o volume é montado em `/var/lib/postgresql`.
- **Detalhes da ingestão que parecem desnecessários, mas não são:**
  - `finalizada_em` usa o `now()` do Postgres, não `new Date()`: o banco guarda microssegundos e o JS só
    milissegundos, então um `new Date()` arredondado podia ficar antes de `iniciada_em` e violar
    `finalizada_apos_inicio`. Dentro de uma transação, porém, `now()` é a hora em que ela **começou**: por isso o fim
    da ingestão e do reprocessamento é gravado com `clock_timestamp()`, a hora real, ou a duração sairia errada.
  - `return await db.transaction(...)` dentro do `try`: sem o `await`, a falha escapa do `catch` e a execução fica
    presa em `em_andamento`.
  - Scripts (`ingest.ts`, `migrate.ts`) chamam `closeConnection()` no `finally`: sem fechar o pool, o processo não
    termina.
  - O `Pool` tem `connectionTimeoutMillis` (o padrão do `pg` é esperar para sempre) e um handler de `error` (sem ele,
    um erro numa conexão ociosa derruba o processo).
- **Configuração sem valor padrão:** portas e URLs (`DATABASE_URL`, `PORT`, `API_URL`, `MCP_PUBLIC_URL`...)
  são obrigatórias; se faltarem, o processo para com erro em vez de assumir `localhost:porta` (`src/shared/env.ts`; no
  front, `src/instrumentation.ts` encerra o servidor ao subir). O build do front não precisa delas. `/health` responde 503 se o
  banco estiver fora do ar.
- **API do WordPress da SINTER:** sem `lang=pt` responde 302, e `/pages` às vezes escreve HTML de plugin antes do
  JSON (o source corta até o início da lista ou falha com erro claro).
- **API do WordPress da UFSC (versão 4.7):** ignora o parâmetro `_fields` (a resposta vem completa); o total de páginas
  vem no header `X-WP-TotalPages`; títulos vêm com entidades HTML (`&#8211;`, `&amp;`); `date_gmt` vem sem o `Z`.
  Filtre por tag usando o ID, descoberto a partir do slug `graduacao`.
- **Next 16 com `cacheComponents: true`:** componentes que fazem fetch a cada requisição precisam de `<Suspense>` em
  volta, senão o build falha. Em `error.tsx`, a prop para tentar de novo se chama `retry`, não `reset`.
