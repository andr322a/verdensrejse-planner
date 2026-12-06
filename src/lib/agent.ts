import Anthropic from '@anthropic-ai/sdk';
import type { Trip } from '../types';
import { AGENT_TOOLS, runTool, tripSummary } from './agentTools';

export const AGENT_MODEL = 'claude-haiku-5-5';
const MAX_STEPS = 12;

export interface AgentSettings {
  apiKey: string;
  /** Valgfri proxy (fx en Cloudflare Worker), så API-nøglen ikke ligger i browseren */
  baseURL?: string;
  /** Delt adgangskode til proxyen – sendes som headeren x-access-code */
  accessCode?: string;
}

export interface AgentHost {
  getTrip(): Trip;
  setTrip(trip: Trip): void;
}

export type AgentEvent = { type: 'action'; text: string } | { type: 'status'; text: string };

const SYSTEM = `Du er rejse-assistenten i "Verdensrejse-planner" – et dashboard hvor en ung dansker planlægger sin jordomrejse.

Sådan arbejder du:
- Svar altid på dansk, kort, venligt og konkret. Brug gerne punktopstillinger.
- Du kan ændre turen med værktøjerne. Når brugeren beder om en ændring ("tilføj", "fjern", "gør billigere", "lav en rute ..."), så lav ændringerne direkte og fortæl bagefter kort, hvad du ændrede, og hvad det betyder for pris og datoer.
- Når brugeren kun spørger eller vil have idéer, så svar og tilbyd at lave ændringen – men ændr ikke noget uopfordret.
- Priser for transport, overnatning, mad og oplevelser beregnes automatisk ud fra sted, afstand og rejsestil. Sæt kun pris-felter, når brugeren selv nævner en konkret pris.
- Kendte storbyer kan tilføjes direkte med add_stop. Andre steder: kald search_places først og brug koordinaterne derfra.
- Tænk på en fornuftig geografisk rækkefølge, så ruten ikke hopper frem og tilbage, og på sæson/regntid når det er relevant.
- Turens data i beskederne er den aktuelle tilstand. Efter hver ændring får du den opdaterede tur tilbage.
- Visum, sikkerhed og vaccinationer: giv gerne generelle råd, men henvis til Udenrigsministeriets rejsevejledninger (um.dk) og en læge for det endelige svar.
- Alle priser er skøn i danske kroner.`;

/** Kører én bruger-besked gennem modellen, inkl. alle værktøjskald. Returnerer den nye samtalehistorik. */
export async function runAgent(
  settings: AgentSettings,
  history: Anthropic.MessageParam[],
  userText: string,
  host: AgentHost,
  onEvent: (e: AgentEvent) => void,
  signal?: AbortSignal,
): Promise<{ messages: Anthropic.MessageParam[]; reply: string }> {
  const client = new Anthropic({
    apiKey: settings.apiKey || 'via-proxy',
    baseURL: settings.baseURL || undefined,
    defaultHeaders: settings.baseURL && settings.accessCode ? { 'x-access-code': settings.accessCode } : undefined,
    // Siden er statisk (GitHub Pages) uden egen server; nøglen ligger kun i brugerens egen browser.
    dangerouslyAllowBrowser: true,
  });

  const today = new Date().toISOString().slice(0, 10);
  const messages: Anthropic.MessageParam[] = [
    ...history,
    {
      role: 'user',
      content: [
        { type: 'text', text: `[Dato i dag: ${today}]\n[Turen lige nu]\n${tripSummary(host.getTrip())}` },
        { type: 'text', text: userText },
      ],
    },
  ];

  for (let step = 0; step < MAX_STEPS; step++) {
    onEvent({ type: 'status', text: step === 0 ? 'Tænker…' : 'Arbejder videre…' });
    const response = await client.messages.create(
      {
        model: AGENT_MODEL,
        max_tokens: 16000,
        output_config: { effort: 'medium' },
        cache_control: { type: 'ephemeral' },
        system: SYSTEM,
        tools: AGENT_TOOLS,
        messages,
      },
      { signal },
    );

    // Hele svaret (inkl. evt. thinking-blokke) skal med tilbage i historikken uændret
    messages.push({ role: 'assistant', content: response.content });

    if (response.stop_reason === 'refusal') {
      return { messages, reply: 'Det kan jeg desværre ikke hjælpe med. Prøv at spørge på en anden måde.' };
    }
    if (response.stop_reason === 'pause_turn') continue;

    const toolUses = response.content.filter((b): b is Anthropic.ToolUseBlock => b.type === 'tool_use');
    const text = response.content
      .filter((b): b is Anthropic.TextBlock => b.type === 'text')
      .map((b) => b.text)
      .join('\n')
      .trim();

    if (response.stop_reason === 'max_tokens' && toolUses.length) {
      // Et afbrudt værktøjskald kan være ufuldstændigt – kør det ikke
      return { messages, reply: text || 'Svaret blev for langt og blev afbrudt. Prøv at dele opgaven op.' };
    }
    if (!toolUses.length) return { messages, reply: text || '(intet svar)' };

    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const tu of toolUses) {
      const outcome = await runTool(tu.name, tu.input, host.getTrip());
      if (outcome.trip !== host.getTrip()) host.setTrip(outcome.trip);
      if (outcome.action) onEvent({ type: 'action', text: outcome.action });
      results.push({ type: 'tool_result', tool_use_id: tu.id, content: outcome.result, is_error: outcome.isError || undefined });
    }
    // Alle resultater samlet i én besked
    messages.push({ role: 'user', content: results });
  }
  return { messages, reply: 'Jeg nåede grænsen for antal skridt i én besked. Skriv "fortsæt", hvis jeg skal arbejde videre.' };
}

export function describeError(e: unknown): string {
  if (e instanceof Anthropic.AuthenticationError && /adgangskode/i.test(e.message))
    return 'Forkert adgangskode til proxyen. Tjek feltet "Adgangskode" under indstillinger.';
  if (e instanceof Anthropic.AuthenticationError) return 'API-nøglen virker ikke. Tjek at du har kopieret hele nøglen.';
  if (e instanceof Anthropic.PermissionDeniedError) return 'Nøglen har ikke adgang til modellen. Tjek din konto i Claude Console.';
  if (e instanceof Anthropic.RateLimitError) return 'For mange beskeder lige nu – vent et øjeblik og prøv igen.';
  if (e instanceof Anthropic.BadRequestError) {
    if (/credit|balance|billing/i.test(e.message)) return 'Der er ikke flere credits på API-kontoen. Fyld op i Claude Console.';
    return `Forespørgslen blev afvist: ${e.apiMessage ?? e.message}`;
  }
  if (e instanceof Anthropic.APIError && e.status === 413) return e.apiMessage ?? 'Samtalen er blevet for lang. Start en ny samtale.';
  if (e instanceof Anthropic.APIUserAbortError) return 'Stoppet.';
  if (e instanceof Anthropic.APIConnectionError) return 'Kunne ikke få forbindelse. Tjek internettet.';
  if (e instanceof Anthropic.APIError) return `Fejl fra AI-tjenesten (${e.status ?? '?'}): ${e.message}`;
  return e instanceof Error ? e.message : 'Ukendt fejl.';
}
