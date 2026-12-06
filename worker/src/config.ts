// Grænser for proxyen. Ligger i sin egen fil, fordi en Worker kun må eksportere handleren fra index.ts.

export const ALLOWED_MODEL = 'claude-haiku-5-5';
export const MAX_TOKENS_LIMIT = 16000;
/** Hele samtalen sendes med hver gang, så der skal være god plads – men ikke uendelig */
export const MAX_BODY_BYTES = 1_000_000;

export const DEFAULT_UPSTREAM = 'https://api.anthropic.com/v1/messages';

export const ALLOWED_ORIGINS = new Set([
  'https://andr322a.github.io',
  'http://localhost:5173',
  'http://localhost:5174',
]);
