#!/usr/bin/env node

import { createHttpApp, startHttpServer } from './http.js';

function integerFromEnv(name: string, fallback: number, min: number, max: number): number {
  const raw = process.env[name]?.trim();
  if (!raw) return fallback;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < min || value > max) {
    throw new Error(`${name} debe ser un entero entre ${min} y ${max}.`);
  }
  return value;
}

const port = integerFromEnv('VERIKO_MCP_HTTP_PORT', 3000, 1, 65535);
const host = process.env.VERIKO_MCP_HTTP_HOST?.trim() || '127.0.0.1';
function listFromEnv(name: string): string[] {
  return (process.env[name] ?? '')
    .split(',')
    .map((value) => value.trim())
    .filter(Boolean);
}

const LOOPBACK = new Set(['127.0.0.1', '::1', 'localhost']);

const allowedOrigins = listFromEnv('VERIKO_MCP_ALLOWED_ORIGINS');
const allowedHosts = listFromEnv('VERIKO_MCP_ALLOWED_HOSTS');
if (allowedHosts.length === 0 && !LOOPBACK.has(host)) {
  throw new Error(
    'VERIKO_MCP_ALLOWED_HOSTS es obligatorio cuando el servidor escucha fuera de 127.0.0.1: ' +
      'indica los nombres de host públicos, separados por comas.',
  );
}

const app = createHttpApp({
  path: process.env.VERIKO_MCP_HTTP_PATH?.trim() || '/mcp',
  allowedOrigins,
  ...(process.env.VERIKO_MCP_RESOURCE_METADATA_URL?.trim()
    ? { resourceMetadataUrl: process.env.VERIKO_MCP_RESOURCE_METADATA_URL.trim() }
    : {}),
  ...(allowedHosts.length > 0 ? { allowedHosts } : {}),
  ...(process.env.VERIKO_MCP_HTTP_MAX_BODY_BYTES
    ? { maxBodyBytes: integerFromEnv('VERIKO_MCP_HTTP_MAX_BODY_BYTES', 0, 1024, 256 * 1024 * 1024) }
    : {}),
  ...(process.env.VERIKO_MCP_HTTP_MAX_INLINE_BYTES
    ? {
        maxInlineArtifactBytes: integerFromEnv(
          'VERIKO_MCP_HTTP_MAX_INLINE_BYTES',
          0,
          1024,
          64 * 1024 * 1024,
        ),
      }
    : {}),
  ...(process.env.VERIKO_MCP_MAX_TOOL_INPUT_ELEMENTS
    ? {
        maxToolInputElements: integerFromEnv(
          'VERIKO_MCP_MAX_TOOL_INPUT_ELEMENTS',
          0,
          1,
          1_000_000,
        ),
      }
    : {}),
  onerror(error) {
    process.stderr.write(`Error HTTP en veriko-mcp: ${error.message}\n`);
  },
});

const server = await startHttpServer(app, { port, host });
process.stderr.write(`veriko-mcp escuchando en http://${host}:${port}\n`);

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.once(signal, () => {
    server.close();
    void app.close().finally(() => process.exit(0));
  });
}
