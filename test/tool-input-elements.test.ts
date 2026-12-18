import assert from 'node:assert/strict';
import { afterEach, describe, it } from 'node:test';

import type { Veriko } from '@veriko-mx/sdk-runtime';

import { DEFAULT_MAX_TOOL_INPUT_ELEMENTS } from '../src/server.js';
import { ALL, connect, type Connected } from './support.js';

const open: Connected[] = [];

afterEach(async () => {
  await Promise.all(open.splice(0).map((item) => item.close()));
});

/** Un cliente falso: si la llamada llega a la herramienta, responde datos. */
const fake = {
  plans: {
    listPublic: async () => ({ data: [{ id: 'integrator' }] }),
  },
} as unknown as Veriko;

async function session(options: Parameters<typeof connect>[0] = {}) {
  const connected = await connect({ config: ALL, client: fake, ...options });
  open.push(connected);
  return connected;
}

/** Argumentos con `n` elementos en total: un miembro y un arreglo de `n - 1`. */
function argsWithElements(n: number): Record<string, unknown> {
  return { relleno: Array.from({ length: n - 1 }, () => 0) };
}

function text(result: { content: unknown }): string {
  const first = (result.content as Array<{ type: string; text?: string }>)[0];
  return first?.text ?? '';
}

describe('tope de elementos de entrada (CVE-2026-111768)', () => {
  it('rechaza un tools/call que supera el tope configurado, antes de ejecutar la herramienta', async () => {
    const { client } = await session({ maxToolInputElements: 5 });
    const result = await client.callTool({
      name: 'veriko_list_public_plans',
      arguments: argsWithElements(9),
    });
    assert.equal(result.isError, true);
    assert.match(text(result), /maximum of 5 elements/);
  });

  it('deja pasar una llamada normal con el tope por omisión', async () => {
    const { client } = await session();
    const result = await client.callTool({ name: 'veriko_list_public_plans', arguments: {} });
    assert.equal(result.isError, undefined);
    assert.deepEqual(result.structuredContent, { data: [{ id: 'integrator' }] });
  });

  it('el tope por omisión corta un payload de elementos diminutos', async () => {
    const { client } = await session();
    const result = await client.callTool({
      name: 'veriko_list_public_plans',
      arguments: argsWithElements(DEFAULT_MAX_TOOL_INPUT_ELEMENTS + 1),
    });
    assert.equal(result.isError, true);
    assert.match(text(result), new RegExp(`maximum of ${DEFAULT_MAX_TOOL_INPUT_ELEMENTS} elements`));
  });
});
