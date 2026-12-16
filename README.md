<img src="frontend/src/app/icon.svg" alt="SIA" width="96">

# SIA · Oportunidades internacionais da UFSC

**Site:** https://sia-ufsc.vercel.app

Reúne as oportunidades internacionais de graduação que a SINTER/UFSC publica em
[oportunidadesinternacionais.ufsc.br](https://oportunidadesinternacionais.ufsc.br/tag/graduacao/) e as mostra numa
lista simples. Cada post ganha uma ficha (países, prazo, bolsa, público) e uma situação: aberta, encerrada ou sem
prazo informado.

Também dá para perguntar sobre as oportunidades ao **Claude** ou ao **ChatGPT**: o projeto tem um servidor
[MCP](https://modelcontextprotocol.io) público, em `https://sia-ufsc-api.vercel.app/mcp`. O passo a passo para conectar
fica na página [Conectar com IA](https://sia-ufsc.vercel.app/conectar-ia) do site.

> Projeto independente, sem vínculo oficial com a UFSC. Confira sempre a publicação original.

## Como funciona

```
UFSC (WordPress) ──► GitHub Actions, todo dia ──► Supabase (Postgres)
                                                   bronze ─► prata ─► ouro (view oportunidades_ia)
                                                                        │  só leitura
                                       Vercel: API Express ◄────────────┘
                                         ├── /oportunidades ──► site Next.js
                                         └── /mcp ────────────► Claude / ChatGPT
```

- **Ingestão (ETL):** busca os posts na API do WordPress, guarda o JSON cru (bronze), converte em texto limpo e
  Markdown (prata) e marca os posts que saíram do site. Roda no GitHub Actions, que é o único lugar com permissão
  de escrita no banco.
- **Fichas:** extraídas por IA com base num gabarito (`backend/evals/oportunidades/`).
- **Ouro:** a view `oportunidades_ia` junta post e ficha e calcula a situação com a data de Brasília. A API e o MCP
  leem só dela, com um usuário que só tem permissão de leitura.

## Stack

| Parte | Tecnologia |
|---|---|
| API e ingestão | Node 22 (TypeScript sem build), Express 5, Drizzle ORM, PostgreSQL |
| Site | Next.js 16, React 19, Tailwind 4 |
| IA | servidor MCP (Model Context Protocol) |
| Testes | `node:test`, com Postgres de verdade |
| Produção | Vercel (site e API), Supabase (banco), GitHub Actions (ingestão diária) |

## Rodando localmente

Precisa de Node 22 e Docker.

```bash
cp backend/.env.example backend/.env
cp frontend/.env.example frontend/.env.local
(cd backend && npm install) && (cd frontend && npm install)
make          # banco, API (3333), site (3000) e a ingestão, que já roda ao subir
```

Testes: `cd backend && npm test`.

## Estrutura

```
backend/    API, MCP, ingestão, migrations (drizzle/) e testes (tests/)
frontend/   site Next.js
.github/    workflow da ingestão diária
```

Os detalhes de arquitetura, as decisões e as armadilhas estão no [AGENTS.md](AGENTS.md).
