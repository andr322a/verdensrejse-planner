/**
 * AI-proxy til Verdensrejse-planner (Cloudflare Worker).
 *
 * Browseren sender Messages API-kald hertil i stedet for direkte til Anthropic.
 * Workeren tjekker adgangskoden, begrænser hvad der må spørges om, og sætter selv
 * API-nøglen på, så nøglen aldrig ligger i brugerens browser.
 */

import { ALLOWED_MODEL, ALLOWED_ORIGINS, DEFAULT_UPSTREAM, MAX_BODY_BYTES, MAX_TOKENS_LIMIT } from './config';

export interface Env {
  /** Anthropic API-nøgle – sættes med `wrangler secret put ANTHROPIC_API_KEY` */
  ANTHROPIC_API_KEY: string;
  /** Delt adgangskode, som appen sender i `x-access-code` – `wrangler secret put ACCESS_CODE` */
  ACCESS_CODE: string;
  /** Kun til lokal test (fx i .dev.vars): send videre til en falsk server i stedet for Anthropic */
  UPSTREAM_URL?: string;
}

/** Svar-headere fra Anthropic, som browseren må se (resten smides væk) */
const PASS_RESPONSE_HEADERS = ['content-type', 'request-id', 'retry-after'];

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const origin = request.headers.get('origin');
    if (!origin || !ALLOWED_ORIGINS.has(origin)) {
      return new Response('Origin ikke tilladt', { status: 403 });
    }
    const cors = corsHeaders(origin);

    const url = new URL(request.url);
    if (url.pathname !== '/v1/messages') return error(404, 'not_found_error', 'Ukendt adresse.', cors);

    if (request.method === 'OPTIONS') {
      // CORS-preflight. SDK'et sender en række x-stainless-*-headere; de må gerne sendes
      // hertil, men bliver ikke sendt videre til Anthropic.
      const requested = request.headers.get('access-control-request-headers');
      const headers = new Headers(cors);
      headers.set('access-control-allow-methods', 'POST, OPTIONS');
      if (requested) headers.set('access-control-allow-headers', requested);
      headers.set('access-control-max-age', '86400');
      return new Response(null, { status: 204, headers });
    }
    if (request.method !== 'POST') return error(405, 'invalid_request_error', 'Kun POST er tilladt.', cors);

    if (!env.ACCESS_CODE || !env.ANTHROPIC_API_KEY) {
      return error(500, 'api_error', 'Proxyen mangler ANTHROPIC_API_KEY eller ACCESS_CODE.', cors);
    }
    const code = request.headers.get('x-access-code') ?? '';
    if (!(await safeEqual(code, env.ACCESS_CODE))) {
      return error(401, 'authentication_error', 'Forkert eller manglende adgangskode til proxyen.', cors);
    }

    const version = request.headers.get('anthropic-version');
    if (!version || !/^\d{4}-\d{2}-\d{2}$/.test(version)) {
      return error(400, 'invalid_request_error', 'Mangler gyldig anthropic-version-header.', cors);
    }

    const declared = Number(request.headers.get('content-length') ?? 0);
    if (declared > MAX_BODY_BYTES) return tooLarge(cors);
    const raw = await readLimited(request, MAX_BODY_BYTES);
    if (raw === null) return tooLarge(cors);

    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return error(400, 'invalid_request_error', 'Forespørgslen er ikke gyldig JSON.', cors);
    }
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return error(400, 'invalid_request_error', 'Forespørgslen skal være et JSON-objekt.', cors);
    }
    const { model, max_tokens } = body as { model?: unknown; max_tokens?: unknown };
    if (model !== ALLOWED_MODEL) {
      return error(400, 'invalid_request_error', `Proxyen tillader kun modellen ${ALLOWED_MODEL}.`, cors);
    }
    if (typeof max_tokens !== 'number' || !Number.isInteger(max_tokens) || max_tokens < 1 || max_tokens > MAX_TOKENS_LIMIT) {
      return error(400, 'invalid_request_error', `max_tokens skal være et heltal mellem 1 og ${MAX_TOKENS_LIMIT}.`, cors);
    }

    // Kun de headere Anthropic skal bruge – browserens x-api-key, cookies, x-stainless-* osv. sendes ikke videre
    let upstream: Response;
    try {
      upstream = await fetch(env.UPSTREAM_URL || DEFAULT_UPSTREAM, {
        method: 'POST',
        headers: {
          'content-type': 'application/json',
          'anthropic-version': version,
          'x-api-key': env.ANTHROPIC_API_KEY,
        },
        body: raw,
      });
    } catch {
      return error(502, 'api_error', 'Proxyen kunne ikke få fat i Anthropic.', cors);
    }

    const headers = new Headers(cors);
    for (const name of PASS_RESPONSE_HEADERS) {
      const value = upstream.headers.get(name);
      if (value) headers.set(name, value);
    }
    return new Response(upstream.body, { status: upstream.status, headers });
  },
};

function corsHeaders(origin: string): Headers {
  return new Headers({
    'access-control-allow-origin': origin,
    'access-control-expose-headers': 'request-id, retry-after',
    vary: 'Origin',
  });
}

/** Fejl i samme format som Anthropic, så SDK'et i appen forstår dem */
function error(status: number, type: string, message: string, cors: Headers): Response {
  const headers = new Headers(cors);
  headers.set('content-type', 'application/json');
  return new Response(JSON.stringify({ type: 'error', error: { type, message } }), { status, headers });
}

function tooLarge(cors: Headers): Response {
  return error(413, 'request_too_large', 'Samtalen er blevet for lang. Start en ny samtale.', cors);
}

/** Læser body som tekst, men giver op (null), hvis den er større end `limit` bytes */
async function readLimited(request: Request, limit: number): Promise<string | null> {
  if (!request.body) return '';
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const all = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    all.set(c, offset);
    offset += c.byteLength;
  }
  return new TextDecoder().decode(all);
}

/** Sammenligner i konstant tid (via SHA-256), så adgangskoden ikke kan gættes ud fra svartider */
async function safeEqual(a: string, b: string): Promise<boolean> {
  const enc = new TextEncoder();
  const [ha, hb] = await Promise.all([
    crypto.subtle.digest('SHA-256', enc.encode(a)),
    crypto.subtle.digest('SHA-256', enc.encode(b)),
  ]);
  const x = new Uint8Array(ha);
  const y = new Uint8Array(hb);
  let diff = 0;
  for (let i = 0; i < x.length; i++) diff |= x[i] ^ y[i];
  return diff === 0;
}
