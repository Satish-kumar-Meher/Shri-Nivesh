import type { IncomingMessage, ServerResponse } from 'node:http';
import { createApiApp } from '../server/createApp.js';

// Disable Vercel's default body parser so Express handles JSON payloads natively
// (POST /api/mf/metrics), and allow up to 60s for cold peer-quartile cohorts.
export const config = {
  api: {
    bodyParser: false,
  },
  maxDuration: 60,
};

const app = createApiApp();

export default function handler(req: IncomingMessage, res: ServerResponse): void {
  const rawUrl = req.url ?? '/';
  const parsed = new URL(rawUrl, 'http://localhost');
  const rewrittenPath = parsed.searchParams.get('__path');

  if (rewrittenPath) {
    parsed.searchParams.delete('__path');
    const normalizedPath = rewrittenPath.startsWith('/') ? rewrittenPath : `/${rewrittenPath}`;
    const query = parsed.searchParams.toString();
    req.url = query ? `${normalizedPath}?${query}` : normalizedPath;
  }

  app(req as Parameters<typeof app>[0], res as Parameters<typeof app>[1]);
}
