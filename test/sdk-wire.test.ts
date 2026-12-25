import assert from 'node:assert/strict';
import { after, before, beforeEach, describe, it } from 'node:test';

import type { Veriko } from '@veriko-mx/sdk-runtime';

import { TOOL_CATALOG } from '../src/catalog.js';
import { clientFor, json, startFakeApi, type FakeApi, type SeenRequest } from './support.js';

let api: FakeApi;
let client: Veriko;

before(async () => {
  api = await startFakeApi();
  client = clientFor(api);
});

after(async () => {
  await api.close();
});

beforeEach(() => {
  api.seen.length = 0;
});

async function invoke(operationId: string, args: Record<string, unknown>): Promise<SeenRequest> {
  const tool = TOOL_CATALOG.find((candidate) => candidate.operationId === operationId);
  assert.ok(tool, operationId);
  await tool.invoke(client, args).catch(() => undefined);
  const request = api.seen[0];
  assert.ok(request, `${operationId} nunca llegó a la API`);
  return request;
}

const body = (request: SeenRequest) => JSON.parse(request.body) as Record<string, unknown>;
const search = (request: SeenRequest) => new URL(request.url, 'http://x').searchParams;

const direct = {
  send_date: '2026-09-19',
  amount: 100,
  tracking_key: 'ABC-123',
  beneficiary_account: '012180004412345678',
};

describe('lo que el SDK envía a la API: validaciones', () => {
  it('envía los nombres canónicos en inglés y ningún alias anterior', async () => {
    const request = await invoke('validateDirect', {
      ...direct,
      numeric_reference: '1234567',
      sender_bank: '40012',
      receiver_bank: '40002',
      recipient_is_bank: true,
      client_ref: 'order-4812',
    });

    assert.equal(request.url, '/v1/validate');
    assert.deepEqual(body(request), {
      send_date: '2026-09-19',
      amount: 100,
      tracking_key: 'ABC-123',
      numeric_reference: '1234567',
      beneficiary_account: '012180004412345678',
      sender_bank: '40012',
      receiver_bank: '40002',
      recipient_is_bank: true,
      client_ref: 'order-4812',
    });
  });

  it('envía candidate_accounts sin beneficiary_account, en los dos caminos', async () => {
    const candidates = ['012180004412345678', '002010077777777771'];

    const sync = await invoke('validateDirect', {
      send_date: '2026-09-19',
      amount: 100,
      tracking_key: 'ABC-123',
      candidate_accounts: candidates,
    });
    assert.deepEqual(body(sync).candidate_accounts, candidates);
    assert.equal('beneficiary_account' in body(sync), false);

    api.seen.length = 0;
    const ocr = await invoke('validateOcr', {
      image_url: 'https://example.com/a.png',
      candidate_accounts: candidates,
      async: true,
    });
    assert.equal(ocr.url, '/v1/validate-ocr?async=1');
    assert.deepEqual(body(ocr).candidate_accounts, candidates);
  });

  it('envía los campos del OCR con sus nombres en inglés, recipient_is_bank y retain_image', async () => {
    const request = await invoke('validateOcr', {
      image_url: 'https://example.com/a.png',
      sender_bank: '40012',
      receiver_bank: '40002',
      recipient_is_bank: true,
      retain_image: false,
    });

    assert.deepEqual(body(request), {
      image_url: 'https://example.com/a.png',
      sender_bank: '40012',
      receiver_bank: '40002',
      recipient_is_bank: true,
      retain_image: false,
    });
  });

  it('envía async=1 sólo cuando se pide, con un encabezado Idempotency-Key', async () => {
    const sync = await invoke('validateDirect', direct);
    assert.equal(sync.url, '/v1/validate');
    assert.match(String(sync.headers['idempotency-key']), /^veriko_mcp_/);
    api.seen.length = 0;
    const queued = await invoke('validateDirect', { ...direct, async: true });
    assert.equal(queued.url, '/v1/validate?async=1');
  });

  it('envía la política de reintentos con las claves de la API', async () => {
    const request = await invoke('validateDirect', {
      ...direct,
      retry_policy: { enabled: true, max_retries: 2, interval_seconds: 600, outcomes: ['not_found'] },
    });
    assert.deepEqual(body(request).retry_policy, {
      enabled: true,
      max_retries: 2,
      interval_seconds: 600,
      outcomes: ['not_found'],
    });
  });

  it('envía client_ref como filtro del listado, de las estadísticas y de la exportación', async () => {
    for (const [operationId, path] of [
      ['listValidations', '/v1/validations'],
      ['validationStats', '/v1/validations/stats'],
      ['exportValidations', '/v1/validations/export'],
    ] as const) {
      api.seen.length = 0;
      const request = await invoke(operationId, { client_ref: 'order 4812' });
      assert.equal(new URL(request.url, 'http://localhost').pathname, path);
      assert.equal(search(request).get('client_ref'), 'order 4812', operationId);
    }
  });

  it('no envía referencia cuando no hay client_ref', async () => {
    assert.equal((await invoke('listValidations', {})).url.includes('client_ref'), false);
  });

  it('with_deleted conserva el significado de la API: 0 sólo activas, 1 sólo retiradas, ausente ambas', async () => {
    assert.equal(search(await invoke('listValidations', { with_deleted: 1 })).get('with_deleted'), '1');
    api.seen.length = 0;
    assert.equal(search(await invoke('listValidations', { with_deleted: 0 })).get('with_deleted'), '0');
    api.seen.length = 0;
    assert.equal(search(await invoke('listValidations', {})).has('with_deleted'), false);
  });

  it('with_archived conserva el significado de la API en el listado y en la exportación', async () => {
    assert.equal(search(await invoke('listBeneficiaries', { with_archived: 1 })).get('with_archived'), '1');
    api.seen.length = 0;
    assert.equal(search(await invoke('exportBeneficiaries', { with_archived: 0 })).get('with_archived'), '0');
    api.seen.length = 0;
    assert.equal(search(await invoke('listBeneficiaries', {})).has('with_archived'), false);
  });

  it('envía per_page, listas de estados y bancos separados por comas', async () => {
    const request = await invoke('listValidations', {
      per_page: 5,
      status: ['valid', 'returned'],
      banks: ['40012', '40014'],
      amount_min: 10,
    });
    const params = search(request);
    assert.equal(params.get('per_page'), '5');
    assert.equal(params.get('status'), 'valid,returned');
    assert.equal(params.get('banks'), '40012,40014');
    assert.equal(params.get('amount_min'), '10');
  });

  it('revisar un pago es un POST a /recheck sin cuerpo', async () => {
    const request = await invoke('recheckValidation', { validation_id: 'f47ac10b-58cc-4372-a567-0e02b2c3d479' });

    assert.equal(request.method, 'POST');
    assert.equal(request.url, '/v1/validations/f47ac10b-58cc-4372-a567-0e02b2c3d479/recheck');
    assert.equal(request.body, '');
  });

  it('un PUT de política de reintentos lleva retry_policy y un Idempotency-Key', async () => {
    const request = await invoke('updateMyRetryPolicy', { retry_policy: { enabled: false } });
    assert.equal(request.method, 'PUT');
    assert.deepEqual(body(request), { retry_policy: { enabled: false } });
    assert.match(String(request.headers['idempotency-key']), /^veriko_mcp_/);
  });
});

describe('lo que el SDK envía a la API: catálogo, cuentas y entregas', () => {
  it('el calendario SPEI es un GET con el año en la ruta', async () => {
    const request = await invoke('getSpeiCalendar', { year: 2026 });

    assert.equal(request.method, 'GET');
    assert.equal(request.url, '/v1/public/spei-calendar/2026');
  });

  it('validateAccount es un GET con account y type', async () => {
    const request = await invoke('validateAccount', { account: '0121800', type: 'clabe' });

    assert.equal(request.method, 'GET');
    assert.equal(new URL(request.url, 'http://x').pathname, '/v1/beneficiaries/validate-account');
    assert.equal(search(request).get('account'), '0121800');
    assert.equal(search(request).get('type'), 'clabe');
  });

  it('crear un beneficiario envía los dígitos y bank_code', async () => {
    const request = await invoke('createBeneficiary', { account_number: '5512 345678', bank_code: '40012', label: 'Ana' });

    assert.deepEqual(body(request), { account_number: '5512345678', bank_code: '40012', label: 'Ana' });
  });

  it('los filtros de entregas viajan con los nombres de la API y el formato', async () => {
    const request = await invoke('listAllDeliveries', {
      endpoint_id: ['a1b2c3d4-e5f6-4789-abcd-ef0123456789', '7c9e6679-7425-40de-944b-e07fc1f90ae7'],
      status: ['failed', 'retrying'],
      response_status: ['5xx', 404],
      from: '2026-10-01',
      min_attempt: 2,
    });

    const url = new URL(request.url, 'http://x');
    assert.equal(url.pathname, '/v1/webhooks/deliveries');
    assert.equal(
      url.searchParams.get('endpoint_id'),
      'a1b2c3d4-e5f6-4789-abcd-ef0123456789,7c9e6679-7425-40de-944b-e07fc1f90ae7',
    );
    assert.equal(url.searchParams.get('status'), 'failed,retrying');
    assert.equal(url.searchParams.get('response_status'), '5xx,404');
    assert.equal(url.searchParams.get('from'), '2026-10-01');
    assert.equal(url.searchParams.get('min_attempt'), '2');
  });

  it('un endpoint con filtro exporta desde el listado global', async () => {
    const request = await invoke('exportWebhookDeliveries', {
      webhook_id: 'a1b2c3d4-e5f6-4789-abcd-ef0123456789',
      q: 'erp.example.com',
    });

    const url = new URL(request.url, 'http://x');
    assert.equal(url.pathname, '/v1/webhooks/deliveries/export');
    assert.equal(url.searchParams.get('endpoint_id'), 'a1b2c3d4-e5f6-4789-abcd-ef0123456789');
    assert.equal(url.searchParams.get('q'), 'erp.example.com');
  });

  it('una importación de beneficiarios envía el nombre del archivo y el modo de lectura', async () => {
    const request = await invoke('createBeneficiaryImport', {
      file_base64: Buffer.from('a,b').toString('base64'),
      filename: 'beneficiaries.xlsx',
      parse_mode: 'free',
    });
    assert.equal(request.method, 'POST');
    assert.equal(request.url, '/v1/beneficiaries/imports');
    assert.match(request.body, /beneficiaries\.xlsx/);
    assert.match(request.body, /free/);
  });

  it('los reportes de finanzas envían month y format, y nunca user_id', async () => {
    const request = await invoke('getFinanceMonthly', { month: '2026-09', format: 'preview' });
    assert.equal(search(request).get('month'), '2026-09');
    assert.equal(search(request).has('user_id'), false);
  });

  it('una solicitud de exportación de CEP envía el rango y un Idempotency-Key', async () => {
    const request = await invoke('createFinanceCepExport', { from: '2026-09-01', to: '2026-09-30' });
    assert.deepEqual(body(request), { from: '2026-09-01', to: '2026-09-30' });
    assert.match(String(request.headers['idempotency-key']), /^veriko_mcp_/);
  });
});

describe('lo que el SDK envía a la API: parámetros y listas paginadas', () => {
  it('envía source_validation_id al validar, en la respuesta directa y en la asíncrona', async () => {
    const source = '3fa85f64-5717-4562-b3fc-2c963f66afa6';
    for (const async of [false, true]) {
      api.seen.length = 0;
      const request = await invoke('validateDirect', { ...direct, source_validation_id: source, async });
      assert.equal(body(request).source_validation_id, source);
    }
  });

  it('pide una sola página de beneficiarios y de webhooks, con sus filtros', async () => {
    const beneficiaries = search(
      await invoke('listBeneficiaries', { q: 'renta', date: '2026-12-01', banks: ['40012', '40002'], per_page: 20, with_archived: 0 }),
    );
    assert.deepEqual(Object.fromEntries(beneficiaries), {
      q: 'renta',
      date: '2026-12-01',
      banks: '40012,40002',
      page: '1',
      per_page: '20',
      with_archived: '0',
    });

    api.seen.length = 0;
    const webhooks = await invoke('listWebhooks', { q: 'pagos', page: 2, per_page: 10 });
    assert.equal(new URL(webhooks.url, 'http://x').pathname, '/v1/webhooks');
    assert.deepEqual(Object.fromEntries(search(webhooks)), { q: 'pagos', page: '2', per_page: '10' });
  });

  it('no recorre las demás páginas cuando no se pide ninguna', async () => {
    const reply = api.reply;
    api.reply = (_request, response) =>
      json(response, 200, {
        data: [{ id: '1', type: 'webhook_endpoint', attributes: {} }],
        meta: { pagination: { page: 1, per_page: 50, total: 120, total_pages: 3 } },
      });
    try {
      for (const operationId of ['listWebhooks', 'listBeneficiaries']) {
        api.seen.length = 0;
        const tool = TOOL_CATALOG.find((candidate) => candidate.operationId === operationId)!;
        const result = (await tool.invoke(client, {})) as Record<string, unknown>;
        assert.equal(api.seen.length, 1, operationId);
        assert.equal(search(api.seen[0]!).get('page'), '1', operationId);
        assert.equal((result.items as unknown[]).length, 1, operationId);
        assert.deepEqual(
          [result.page, result.per_page, result.total, result.total_pages, result.has_next],
          [1, 50, 120, 3, true],
          operationId,
        );
      }
    } finally {
      api.reply = reply;
    }
  });

  it('lista las peticiones hechas con clave de API, con su paginación', async () => {
    const request = await invoke('listApiRequests', { page: 2, per_page: 100 });
    assert.equal(request.method, 'GET');
    assert.equal(new URL(request.url, 'http://x').pathname, '/v1/api/requests');
    assert.deepEqual(Object.fromEntries(search(request)), { page: '2', per_page: '100' });
  });

  it('entrega el uso de la API con los datos en attributes', async () => {
    const reply = api.reply;
    const data = { type: 'api_usage', attributes: { requests_today: 42, requests_month: 580, recent_requests: [] } };
    api.reply = (_request, response) => json(response, 200, { data, meta: {} });
    try {
      const tool = TOOL_CATALOG.find((candidate) => candidate.operationId === 'getApiUsage')!;
      assert.deepEqual(await tool.invoke(client, {}), data);
    } finally {
      api.reply = reply;
    }
  });
});
