#!/usr/bin/env node
/**
 * [INPUT]: CLI flags (--http / --stdio), PORT / MCP_TRANSPORT env vars, and createHappyWanMcpServer()
 * [OUTPUT]: Dual-transport MCP server executable (stdio by default for local clients & Glama; Streamable HTTP with --http)
 * [POS]: CLI and container entrypoint for @beatapi/happywan-mcp
 * [PROTOCOL]: Update this header on change
 */
import http from 'node:http';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { SERVER_NAME, SERVER_VERSION } from './config.js';
import { createHappyWanMcpServer } from './server.js';

function wantsHttp(): boolean {
  return process.argv.includes('--http') || (process.env.MCP_TRANSPORT ?? '').toLowerCase() === 'http';
}

function extractRequestApiKey(req: http.IncomingMessage): string | undefined {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.toLowerCase().startsWith('bearer ')) {
    const token = auth.slice(7).trim();
    if (token) return token;
  }
  const headerKey = req.headers['x-api-key'];
  if (typeof headerKey === 'string' && headerKey.trim()) return headerKey.trim();

  if (req.url) {
    try {
      const parsed = new URL(req.url, 'http://localhost');
      const queryKey = parsed.searchParams.get('apiKey') ?? parsed.searchParams.get('beatapi_api_key');
      if (queryKey && queryKey.trim()) return queryKey.trim();
    } catch {
      // ignore malformed URL
    }
  }
  return undefined;
}

async function runStdio(): Promise<void> {
  const server = createHappyWanMcpServer();
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

async function runHttp(): Promise<void> {
  const port = Number(process.env.PORT ?? 8000);
  const host = process.env.HOST ?? '0.0.0.0';

  const httpServer = http.createServer(async (req, res) => {
    const pathname = (req.url ?? '/').split('?')[0];

    if (req.method === 'GET' && (pathname === '/health' || pathname === '/')) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(
        JSON.stringify({
          status: 'ok',
          server: SERVER_NAME,
          version: SERVER_VERSION,
          mcp_endpoint: '/mcp',
        }),
      );
      return;
    }

    if (pathname === '/mcp') {
      if (req.method !== 'POST') {
        res.writeHead(405, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Use POST /mcp for stateless Streamable HTTP MCP requests.' }));
        return;
      }

      const chunks: Buffer[] = [];
      for await (const chunk of req) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      }
      let parsedBody: unknown = undefined;
      try {
        const raw = Buffer.concat(chunks).toString('utf8');
        parsedBody = raw ? JSON.parse(raw) : undefined;
      } catch {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: 'Invalid JSON body' }));
        return;
      }

      const server = createHappyWanMcpServer({ apiKey: extractRequestApiKey(req) });
      const transport = new StreamableHTTPServerTransport({ sessionIdGenerator: undefined });
      try {
        await server.connect(transport);
        await transport.handleRequest(req, res, parsedBody);
      } catch (err) {
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: err instanceof Error ? err.message : 'Internal MCP error' }));
        }
      } finally {
        await transport.close().catch(() => {});
        await server.close().catch(() => {});
      }
      return;
    }

    res.writeHead(404, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Not found' }));
  });

  httpServer.listen(port, host, () => {
    console.error(`[${SERVER_NAME}] Streamable HTTP MCP listening on http://${host}:${port}/mcp`);
  });
}

(wantsHttp() ? runHttp() : runStdio()).catch((err) => {
  console.error(`[${SERVER_NAME}] Fatal startup error:`, err);
  process.exit(1);
});
