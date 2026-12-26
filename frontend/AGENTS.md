<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Design system

O visual mora em tokens; os componentes só sabem nomes semânticos. Trocar o estilo inteiro (hoje brutalista) é,
na maior parte, editar um arquivo.

- **`src/shared/theme/theme.css`: a única fonte dos tokens.** Cores (`--color-surface`, `--color-ink`,
  `--color-accent`...), tamanhos de texto (`--text-caption` a `--text-display`), pesos, raios (`--radius-box`,
  `--radius-control`), sombras (`--shadow-raised`), espaçamento, largura do conteúdo e, no `:root`, o que o Tailwind não
  tem como namespace: espessura de borda, foco, deslocamento do clique (`--press-offset`) e caixa alta de títulos.
  As paletas padrão do Tailwind (`--color-*`, `--text-*`, `--radius-*`, `--shadow-*`) são zeradas com `initial`, então
  `bg-red-500` ou `rounded-lg` nem existem: só os tokens.
- **`src/shared/theme/base.css`:** liga os tokens sem namespace a utilities (`edge-strong`, `edge-thin`,
  `heading-case`, `label-case`, `pressable`) e define o foco visível global. Não tem valor cru; não precisa mudar ao
  trocar o tema.
- **`src/shared/theme/fonts.ts`:** carrega as fontes com `next/font` e expõe as variáveis que o `theme.css` usa.
- **`src/shared/ui/`: as primitivas** (`Box`, `Band`, `Stack`, `Cluster`, `Grid`, `Container`, `Heading`, `Text`,
  `TextLink`, `Button`, `ButtonLink`, `Badge`, `BoardCard`, `Mascot`, `SpeechBubble`, `Split`, `Toolbar`, `Notice`, `FieldList`, `CodeBlock`, `Pagination`).
  Só usam utilities de token, sem hex nem pixel. Variação entra por prop (`tone`, `size`, `gap`), nunca por
  `className` vindo de fora: as primitivas nem aceitam `className`.
- **Módulos (`src/modules/*/components/`) só compõem primitivas.** Nenhuma decisão de estilo além de layout. Uma
  necessidade nova de estilo vira variante (prop) numa primitiva ou token novo, não classe solta no módulo.

As ações são botões comuns: o dono testou etiquetas de mala e achou que pareciam enfeite. O rabisco fica no mascote, no balão torto dele (`--radius-bubble`), no risco vermelho do título (`Scribble`) e na letra de mão
(`--font-display`), que é só do título grande da página e do nome SIA. Nos textos, ela é feminina: "a Sia", nunca "o SIA". Botão, subtítulo e texto usam a fonte normal. O resto
das linhas e cantos é reto: o dono recusou os tortos.

Como trocar o tema: edite os valores em `theme.css`. Exemplo, um visual "suave": `--radius-box: 0.75rem`,
`--shadow-raised: 0 8px 24px rgb(0 0 0 / 0.12)`, `--border-width-strong: 1px`, `--color-line: #d4d4d8`,
`--press-offset: 0`, `--heading-transform: none`. Para outra fonte, troque o import em `fonts.ts`.

## Mascote

A Sia é um quero-quero rabiscado à mão, que voa com cachecol e mala. É SVG com os tokens do tema (`shared/ui/mascot.tsx`),
animado só com CSS (`mascot-*` em `base.css`), e fica parado com "reduzir movimento". O traço treme porque o CSS alterna
três filtros de ruído. `icon.svg` e `apple-icon.png` são a cabeça com as cores fixas: se o desenho mudar, mude os três.

## Rotas

No celular (abaixo de 640 px) o cabeçalho mostra Agenda, IA e Sobre; a página inicial e a de cada oportunidade terminam com a `FeedbackStrip`, também só no celular.

- `/`: lista paginada (`?pagina=N`, 20 por página) em abas por tipo (`?tipo=`; a inicial é "Tudo"), a partir de `GET ${API_URL}/oportunidades`
  e `/oportunidades/filtros`. Cada aba tem seus filtros (`KIND_FILTERS` em `oportunidades.search-params.ts`); trocar de
  aba descarta da URL os que a aba nova não tem. No celular, abas e filtros viram uma linha fixa abaixo do cabeçalho
  (`PhoneToolbar`), com os filtros num painel que sobe de baixo (`FilterSheet`). A aba "Não processadas" (publicações sem ficha) não aparece na barra, para os filtros não mudarem de lugar: elas estão em "Tudo", e a aba, aberta pelo endereço, só filtra por situação.
  A aba "Auxílios" (valores pagos só a quem já estuda na UFSC) aparece só com contagem maior que zero ou quando é a atual, e não tem filtro próprio nem agenda do Google. Com mais de quatro abas, a linha do celular desliza para o lado (`ScrollRow`).
  Página inválida vira 1; fora do intervalo mostra aviso com links para a
  primeira e a última.
- `/oportunidades/[id]`: detalhe, de `GET ${API_URL}/oportunidades/:id`. Id inexistente mostra o `not-found.tsx` do
  segmento; com `cacheComponents` a resposta já começou, então o status é 200 com `noindex`. Links vindos dos dados só
  viram `href` se forem http(s) (`safeHttpUrl`).
- `/conectar-agenda`: assinar todos os prazos (`?receber=intercambio|bolsa|selecao_ufsc`), só com Google e Apple. O
  Google usa as agendas públicas do SIA (`googleCalendarId`), porque o celular não assina `.ics`; a Apple usa o `.ics`. O
  calendário de exemplo (`CalendarDemo`) é animado só com CSS e tem datas fixas. Um
  prazo só se salva na página da oportunidade, pela frase "Adicionar à agenda". `/avisos` é o endereço antigo e redireciona. O domínio público vem do `Host` da requisição. Os route
  handlers `/agenda.ics` e `/oportunidades/[id]/agenda.ics` repassam os da API, para o `API_URL` nunca aparecer. Link
  para arquivo usa `<ButtonLink file>` ou `<TextLink file>` (âncora comum, sem o roteador).
- `/conectar-ia`: passo a passo para adicionar o servidor MCP remoto no Claude e no ChatGPT. O endereço vem de
  `MCP_PUBLIC_URL` (em dev, `http://localhost:3333/mcp`). O botão do Claude abre o formulário preenchido
  (`claudeInstallUrl`, formato em https://claude.com/docs/connectors/building/directory-vs-custom). O endereço é lido **na requisição** (`connection()`), não no build. Os
  passos e links de cada IA ficam em `modules/conectar-ia/conectar-ia.content.ts`, com a ajuda oficial de onde vieram:
  confira lá quando os menus mudarem.
- `/sobre`: a ilustração animada de onde o SIA tira as informações (`SourceFlow`, só CSS, com os nomes de
  `readSources`, pausada fora da tela e parada no quadro completo com "reduzir movimento") e os textos sobre o SIA. O
  link fica no rodapé e, no computador, no fim do cabeçalho.
- `/privacidade`: o que o site e o MCP coletam. Mudou o que o site ou o MCP coleta?
  Atualize o texto e a data.
- `/llms.txt` (`conectar-ia.llms.ts`), `/robots.txt` e `/sitemap.xml`: como buscadores e IAs descobrem o site e o MCP.
  O sitemap lista todas as oportunidades com ficha e guarda a lista por um dia. O domínio vem do `Host`
  (`shared/public-origin.ts`). Mudou uma ferramenta do MCP? Atualize o `llms.txt`.
- `/ia` (`oportunidades.plain-text.ts` + `conectar-ia.page-for-ai.ts`): as oportunidades em aberto em texto puro, para
  uma IA sem conector ler por um link. `/conectar-ia` oferece essa mensagem pronta primeiro; o MCP vem depois. Os botões
  usam `?q=`, que não é documentado pelo Claude: se abrir vazio, há o ícone de copiar no próprio campo (`copyLabel` do `CodeBlock`). Nada é
  copiado sem a pessoa pedir.
- O chat de exemplo de `/conectar-ia` é uma simulação: conversas em `conectar-ia.demos.ts`, tempos em
  `conectar-ia.timeline.ts`. Os dados são reais de dezembro de 2026; ao mudar uma conversa, confira no MCP e atualize o
  aviso abaixo do chat. Só anda quando aparece na tela, e com "reduzir movimento" mostra a conversa inteira.
- "Adicionar à agenda: Google" (`oportunidades.google-event.ts`) abre um evento preenchido no último dia do prazo.
