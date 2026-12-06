import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import worker, { type Env } from '../src/index';
import { MAX_BODY_BYTES } from '../src/config';

const env: Env = { ANTHROPIC_API_KEY: 'sk-ant-server-key', ACCESS_CODE: 'rigtig-kode' };
const ORIGIN = 'https://andr322a.github.io';

function req(init: { method?: string; path?: string; headers?: Record<string, string>; body?: unknown } = {}) {
  const body = init.body === undefined ? undefined : typeof init.body === 'string' ? init.body : JSON.stringify(init.body);
  return new Request(`https://proxy.example.workers.dev${init.path ?? '/v1/messages'}`, {
    method: init.method ?? 'POST',
    headers: {
      origin: ORIGIN,
      'content-type': 'application/json',
      'anthropic-version': '2023-06-01',
      'x-access-code': 'rigtig-kode',
      'x-api-key': 'via-proxy',
      'x-stainless-os': 'MacOS',
      cookie: 'hemmelig=1',
      'anthropic-dangerous-direct-browser-access': 'true',
      ...init.headers,
    },
    body,
  });
}

const okBody = { model: 'claude-haiku-5-5', max_tokens: 16000, messages: [{ role: 'user', content: 'Hej' }] };

let fetchMock: ReturnType<typeof vi.fn>;
beforeEach(() => {
  fetchMock = vi.fn(async () =>
    new Response(JSON.stringify({ id: 'msg_1', type: 'message', content: [] }), {
      status: 200,
      headers: { 'content-type': 'application/json', 'request-id': 'req_123', 'set-cookie': 'x=1', 'anthropic-organization-id': 'org' },
    }),
  );
  vi.stubGlobal('fetch', fetchMock);
});
afterEach(() => vi.unstubAllGlobals());

async function errorType(res: Response) {
  return ((await res.json()) as { error: { type: string } }).error.type;
}

describe('videresendelse', () => {
  it('sender til Anthropic med serverens nøgle og kun de nødvendige headere', async () => {
    const res = await worker.fetch(req({ body: okBody }), env);
    expect(res.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledOnce();
    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe('https://api.anthropic.com/v1/messages');
    expect(init.headers).toEqual({
      'content-type': 'application/json',
      'anthropic-version': '2023-06-01',
      'x-api-key': 'sk-ant-server-key',
    });
    expect(JSON.parse(init.body as string)).toEqual(okBody);
  });

  it('sender kun udvalgte svar-headere tilbage, plus CORS', async () => {
    const res = await worker.fetch(req({ body: okBody }), env);
    expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(res.headers.get('request-id')).toBe('req_123');
    expect(res.headers.get('set-cookie')).toBeNull();
    expect(res.headers.get('anthropic-organization-id')).toBeNull();
    expect(await res.json()).toMatchObject({ id: 'msg_1' });
  });

  it('videregiver fejlstatus fra Anthropic', async () => {
    fetchMock.mockResolvedValueOnce(
      new Response('{"type":"error","error":{"type":"rate_limit_error","message":"slow down"}}', {
        status: 429,
        headers: { 'content-type': 'application/json', 'retry-after': '7' },
      }),
    );
    const res = await worker.fetch(req({ body: okBody }), env);
    expect(res.status).toBe(429);
    expect(res.headers.get('retry-after')).toBe('7');
  });

  it('giver 502 hvis Anthropic ikke kan nås', async () => {
    fetchMock.mockRejectedValueOnce(new TypeError('network'));
    const res = await worker.fetch(req({ body: okBody }), env);
    expect(res.status).toBe(502);
  });

  it('bruger UPSTREAM_URL når den er sat (lokal test)', async () => {
    await worker.fetch(req({ body: okBody }), { ...env, UPSTREAM_URL: 'http://localhost:8788/v1/messages' });
    expect(fetchMock.mock.calls[0][0]).toBe('http://localhost:8788/v1/messages');
  });
});

describe('adgangskode', () => {
  it('afviser manglende kode med 401', async () => {
    const r = req({ body: okBody });
    r.headers.delete('x-access-code');
    const res = await worker.fetch(r, env);
    expect(res.status).toBe(401);
    expect(await errorType(res)).toBe('authentication_error');
    expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('afviser forkert kode med 401', async () => {
    const res = await worker.fetch(req({ body: okBody, headers: { 'x-access-code': 'forkert' } }), env);
    expect(res.status).toBe(401);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('giver 500 hvis hemmelighederne ikke er sat', async () => {
    const res = await worker.fetch(req({ body: okBody }), { ANTHROPIC_API_KEY: '', ACCESS_CODE: '' });
    expect(res.status).toBe(500);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe('grænser', () => {
  it('tillader kun claude-haiku-5-5', async () => {
    const res = await worker.fetch(req({ body: { ...okBody, model: 'claude-opus-5-5' } }), env);
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([16001, 0, 1.5, '100', undefined])('afviser max_tokens = %s', async (max_tokens) => {
    const res = await worker.fetch(req({ body: { ...okBody, max_tokens } }), env);
    expect(res.status).toBe(400);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('afviser for store forespørgsler med 413', async () => {
    const big = { ...okBody, messages: [{ role: 'user', content: 'x'.repeat(MAX_BODY_BYTES) }] };
    const res = await worker.fetch(req({ body: big }), env);
    expect(res.status).toBe(413);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('afviser for stor body selv uden content-length', async () => {
    const chunk = new TextEncoder().encode('x'.repeat(256 * 1024));
    let sent = 0;
    const stream = new ReadableStream<Uint8Array>({
      pull(c) {
        if (sent++ < 8) c.enqueue(chunk);
        else c.close();
      },
    });
    const base = req();
    const r = new Request(base.url, { method: 'POST', headers: base.headers, body: stream, duplex: 'half' } as RequestInit);
    const res = await worker.fetch(r, env);
    expect(res.status).toBe(413);
  });

  it('afviser ugyldig JSON', async () => {
    const res = await worker.fetch(req({ body: '{ikke json' }), env);
    expect(res.status).toBe(400);
  });

  it('kræver anthropic-version', async () => {
    const r = req({ body: okBody });
    r.headers.delete('anthropic-version');
    const res = await worker.fetch(r, env);
    expect(res.status).toBe(400);
  });

  it('kun POST /v1/messages', async () => {
    expect((await worker.fetch(req({ path: '/v1/models', method: 'GET' }), env)).status).toBe(404);
    expect((await worker.fetch(req({ method: 'GET' }), env)).status).toBe(405);
  });
});

describe('CORS', () => {
  it('svarer på preflight fra tilladt origin', async () => {
    const res = await worker.fetch(
      req({
        method: 'OPTIONS',
        headers: {
          'access-control-request-method': 'POST',
          'access-control-request-headers': 'content-type,x-access-code,x-stainless-os,anthropic-version,x-api-key',
        },
      }),
      env,
    );
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(res.headers.get('access-control-allow-methods')).toContain('POST');
    expect(res.headers.get('access-control-allow-headers')).toContain('x-access-code');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(['http://localhost:5173', 'http://localhost:5174'])('tillader udvikling fra %s', async (origin) => {
    const res = await worker.fetch(req({ body: okBody, headers: { origin } }), env);
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe(origin);
  });

  it.each(['https://evil.example', 'http://localhost:3000', 'https://andr322a.github.io.evil.example'])(
    'afviser fremmed origin %s',
    async (origin) => {
      const res = await worker.fetch(req({ body: okBody, headers: { origin } }), env);
      expect(res.status).toBe(403);
      expect(res.headers.get('access-control-allow-origin')).toBeNull();
      expect(fetchMock).not.toHaveBeenCalled();
    },
  );

  it('afviser preflight fra fremmed origin', async () => {
    const res = await worker.fetch(req({ method: 'OPTIONS', headers: { origin: 'https://evil.example' } }), env);
    expect(res.status).toBe(403);
  });

  it('afviser kald uden origin', async () => {
    const r = req({ body: okBody });
    r.headers.delete('origin');
    expect((await worker.fetch(r, env)).status).toBe(403);
  });
});
