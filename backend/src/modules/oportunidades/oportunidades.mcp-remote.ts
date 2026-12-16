import { createMcpHandler, McpServer } from '@modelcontextprotocol/server';
import { hostHeaderValidation, toNodeHandler } from '@modelcontextprotocol/node';
import express, { type Express, type NextFunction, type Request, type Response } from 'express';
import { rateLimit } from 'express-rate-limit';
import * as z from 'zod';
import type { Snapshot, SnapshotEntry } from './oportunidades.snapshot.ts';

export const MAX_IDS_PER_READ = 10;

const STATUSES = ['aberta', 'encerrada', 'prazo_nao_informado', 'sem_ficha'] as const;
const LIST_COLUMNS = ['id', 'titulo', 'publicada_em', 'prazo', 'situacao', 'paises', 'bolsa', 'publico'] as const;
const READ_COLUMNS = ['link', 'texto'];
const SHORT_LINK = 'https://oportunidadesinternacionais.ufsc.br/?p=<id>';

type ListFilters = { situacao?: string[]; pais?: string; publicada_desde?: string };

function columnLines(snapshot: Snapshot, names: readonly string[]): string[] {
  return snapshot.columns
    .filter((column) => names.includes(column.name))
    .map((column) => `- ${column.name} (${column.type}): ${column.description ?? 'sem descrição'}`);
}

function describeList(snapshot: Snapshot): string {
  return [
    'Devolve as oportunidades internacionais divulgadas pela SINTER/UFSC, com a ficha extraída por IA de cada uma, ' +
      'a partir de uma cópia dos dados renovada a cada poucos minutos. Sem filtros, devolve todas; os filtros são ' +
      'opcionais e só encurtam a resposta.',
    '',
    snapshot.viewDescription ?? '',
    '',
    'Formato: "colunas" dá a ordem dos campos de cada linha de "oportunidades", das mais recentes para as mais ' +
      'antigas. "hoje" é a data de hoje em Brasília.',
    '',
    'Campos:',
    ...columnLines(snapshot, LIST_COLUMNS),
    '',
    'Como interpretar:',
    '- Prefira "situacao" a comparar datas.',
    '- prazo_nao_informado: post publicado há mais de 6 meses sem prazo quase sempre já passou; trate como ' +
      'provavelmente encerrado e diga isso ao usuário. Nos mais recentes, leia o texto com ler_oportunidade antes de ' +
      'afirmar se está aberto.',
    '- Para requisitos, como se inscrever e o link oficial, use ler_oportunidade.',
    `- O link de qualquer post é ${SHORT_LINK}. Sempre passe o link ao usuário para ele conferir.`,
  ].join('\n');
}

function describeRead(snapshot: Snapshot): string {
  return [
    `Devolve o texto completo e o link oficial de até ${MAX_IDS_PER_READ} oportunidades por chamada, pelos ids que ` +
      'vieram de listar_oportunidades. Peça vários ids na mesma chamada.',
    '',
    'Campos:',
    ...columnLines(snapshot, READ_COLUMNS),
  ].join('\n');
}

function matches(entry: SnapshotEntry, { situacao, pais, publicada_desde }: ListFilters): boolean {
  if (situacao && !situacao.includes(entry.situacao)) return false;
  if (pais && !(entry.paises ?? []).includes(pais)) return false;
  if (publicada_desde && entry.publicada_em < publicada_desde) return false;
  return true;
}

function asJson(value: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(value) }] };
}

export function createSnapshotMcpServer(snapshot: Snapshot): McpServer {
  const server = new McpServer({ name: 'sia-oportunidades', version: '1.0.0' });

  server.registerTool(
    'listar_oportunidades',
    {
      description: describeList(snapshot),
      inputSchema: z.object({
        situacao: z.array(z.enum(STATUSES)).optional().describe('Só as oportunidades nestas situações.'),
        pais: z
          .string()
          .regex(/^[A-Z]{2}$/)
          .optional()
          .describe('Só as que acontecem neste país, em código ISO 3166-1 alfa-2 (DE, IT).'),
        publicada_desde: z
          .string()
          .regex(/^\d{4}-\d{2}-\d{2}$/)
          .optional()
          .describe('Só as publicadas a partir desta data (AAAA-MM-DD).'),
      }),
    },
    async (filters) => {
      const rows = snapshot.entries
        .filter((entry) => matches(entry, filters))
        .map((entry) => LIST_COLUMNS.map((column) => entry[column]));
      return asJson({
        hoje: snapshot.today,
        copia_gerada_em: snapshot.generatedAt,
        total: rows.length,
        colunas: LIST_COLUMNS,
        oportunidades: rows,
      });
    },
  );

  server.registerTool(
    'ler_oportunidade',
    {
      description: describeRead(snapshot),
      inputSchema: z.object({
        ids: z.array(z.number().int().positive()).min(1).max(MAX_IDS_PER_READ).describe('Ids de listar_oportunidades.'),
      }),
    },
    async ({ ids }) => {
      const found = ids.flatMap((id) => snapshot.texts.get(id) ?? []);
      const missing = ids.filter((id) => !snapshot.texts.has(id));
      return asJson({ oportunidades: found, nao_encontrados: missing });
    },
  );

  return server;
}

export type McpHttpOptions = {
  getSnapshot: () => Promise<Snapshot>;
  requestsPerMinute: number;
  allowedHosts: string[];
  trustProxy?: number | false;
};

export function createMcpHttpApp({ getSnapshot, requestsPerMinute, allowedHosts, trustProxy = false }: McpHttpOptions): Express {
  const app = express();
  app.disable('x-powered-by');
  app.set('trust proxy', trustProxy);

  const validateHost = hostHeaderValidation(allowedHosts);
  const handler = createMcpHandler(async () => createSnapshotMcpServer(await getSnapshot()), {
    onerror: (error) => console.error('Erro no servidor MCP remoto:', error),
  });

  app.use('/mcp', (req: Request, res: Response, next: NextFunction) => {
    if (validateHost(req, res)) next();
  });
  app.use(
    '/mcp',
    rateLimit({
      windowMs: 60_000,
      limit: requestsPerMinute,
      standardHeaders: 'draft-8',
      legacyHeaders: false,
      message: { error: 'Muitos pedidos. Espere um minuto e tente de novo.' },
    }),
  );
  app.all('/mcp', toNodeHandler(handler, { onerror: (error) => console.error('Erro no servidor MCP remoto:', error) }));

  return app;
}
