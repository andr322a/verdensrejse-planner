# 🌍 Verdensrejse-planner

**Brug den her:** https://andr322a.github.io/verdensrejse-planner/

Dashboard til at planlægge en jordomrejse: ruten på et verdenskort, budget, tidslinje og
flere gemte versioner af turen. Se den fulde plan i [PLAN.md](PLAN.md).

## Funktioner
- Fem færdige planer som udgangspunkt: Tur 1, 2, 2B, 3 og 4 (afrejse august 2027)
- 🌍 Globus i planetarium-stil med animerede flyruter, landegrænser og hovedstæder – eller et fladt kort
- Klik på et land på globussen: vejr måned for måned, prisniveau, bedste rejsetid – og tilføj det som stop
- ▶ Afspil turen: globussen flyver fra stop til stop med datoer og vejr
- Automatisk prisberegning ud fra sted, afstand og rejsestil (Backpacker / Mellem / Komfort);
  alle tal kan overskrives og sættes tilbage til beregnet
- ✨ Rejse-AI (Claude Haiku), der kan svare på spørgsmål og ændre turen for dig – med fortryd,
  med egen API-nøgle eller via en lille proxy (Cloudflare Worker) med adgangskode
- Verdenskort med nummererede stop, flyruter som storcirkler og bus/tog/båd som linjer
- Tilføj destinationer fra et katalog med ~100 byer og vejledende priser, eller søg frit via OpenStreetMap
- Redigér nætter, transport, overnatning, dagligt forbrug, oplevelser og noter for hvert stop
- Træk-og-slip (eller ↑/↓) for at ændre rækkefølgen
- Budget: samlet pris, budget tilbage, fordeling på kategorier, pris pr. stop og tabelvisning
- Over budget? Se hvad der koster mest og få konkrete spareforslag (fx "3 nætter færre i Sydney
  sparer 2.400 kr.") med én knap – eller spørg Rejse-AI
- ↶ Fortryd i stedet for "Er du sikker?": slet et stop, en tur eller en udgift og fortryd bagefter
- Landeflag ved stop i ruten, tidslinjen og budgettet
- ☀️ Vejr og sæson for hvert stop: temperatur, regntid, høj-/lavsæson, advarsler (monsun, orkaner,
  hede) og bedste rejsetid – og højsæson gør overnatning lidt dyrere
- Tidslinje med datoer og vejrstribe for hvert stop
- 🔗 Del-link: send turen til familie og venner – de ser den skrivebeskyttet og kan gemme en kopi
- Flere ture (fx Plan A / Plan B), dupliker, slet, eksportér/importér som fil
- Gemmes automatisk i browseren · lys/mørk tilstand · virker på mobil

## Kom i gang
```bash
npm install
npm run dev
```
Åbn derefter http://localhost:5173.

## Byg og udgiv
```bash
npm run build
```
Repoet har et GitHub Actions-workflow (`.github/workflows/deploy.yml`), der udgiver siden på
GitHub Pages ved hvert push til `main`. Slå det til under **Settings → Pages → Source: GitHub Actions**.

## Rejse-AI
Klik **✨ Rejse-AI** nederst til højre. Første gang skal der indsættes en API-nøgle fra
[Claude Console](https://platform.claude.com/) (API keys → Create key). Nøglen gemmes kun i
browseren og sendes kun til Anthropic. Claude Haiku 5.5 koster $0,10 pr. million input-tokens og
$0,50 pr. million output-tokens, så en besked koster typisk få øre.

Har man en **AI-proxy** (se nedenfor), behøver man ingen nøgle: åbn ⚙︎ → *Avanceret: brug en
proxy i stedet* og udfyld **Proxy-URL** og **Adgangskode**. Så ligger API-nøglen kun på serveren.

## AI-proxy (Cloudflare Worker)
Mappen [`worker/`](worker/) indeholder en lille Cloudflare Worker, der sender Rejse-AI'ens
beskeder videre til Anthropic med en API-nøgle, som kun ligger hos Cloudflare. Workeren:

- kræver en delt adgangskode i headeren `x-access-code` (ellers 401)
- tillader kun modellen `claude-haiku-5-5`, højst `max_tokens: 16000` og højst 1 MB pr. forespørgsel
- kun svarer siden selv (`https://andr322a.github.io`) og `http://localhost:5173`/`5174` under udvikling
- smider browserens `x-api-key` og øvrige headere væk og sender kun `content-type`,
  `anthropic-version` og serverens nøgle videre

### Deploy (første gang)
Kræver en gratis Cloudflare-konto og en API-nøgle fra [Claude Console](https://platform.claude.com/).
Sæt gerne et månedligt forbrugsloft på nøglen i Claude Console, så adgangskoden ikke kan koste
mere end man har råd til.

```bash
cd worker
npm install
npx wrangler login                        # åbner browseren, log ind på Cloudflare
npx wrangler secret put ANTHROPIC_API_KEY # indsæt API-nøglen fra Claude Console
npx wrangler secret put ACCESS_CODE       # vælg en lang adgangskode, fx fra en password-manager
npx wrangler deploy
```

`wrangler deploy` skriver adressen ud, fx `https://verdensrejse-ai-proxy.<dit-navn>.workers.dev`.
Den adresse og adgangskoden skrives ind i Rejse-AI'ens indstillinger (Proxy-URL og Adgangskode).

- **Skift adgangskode:** `npx wrangler secret put ACCESS_CODE` igen (træder i kraft med det samme).
- **Se forbruget:** i Claude Console under *Usage*; logs fra workeren med `npx wrangler tail`.
- **Fjern proxyen:** `npx wrangler delete`.

### Test lokalt (uden at kalde Anthropic)
```bash
cd worker
npm test                                  # enhedstests med en falsk fetch
cp .dev.vars.example .dev.vars            # test-nøgle, test-kode og en falsk Anthropic-server
node test/mock-anthropic.mjs              # falsk Anthropic på http://localhost:8788
npm run dev                               # workeren på http://localhost:8787
```
Start appen med `npm run dev` i rodmappen, og brug Proxy-URL `http://localhost:8787` med
adgangskoden fra `.dev.vars`. Fjern `UPSTREAM_URL` fra `.dev.vars` for at teste mod det rigtige API.

## Godt at vide
- Turene gemmes i browserens `localStorage` – kun på den enhed og i den browser. Brug
  **⋯ → Eksportér tur** til backup eller for at flytte en tur til en anden enhed.
- Priserne er grove skøn for en budget-rejsende i DKK. Ret dem, når du kender de rigtige priser.
- Vejret er klimanormaler (gennemsnit), ikke en vejrudsigt – tjek altid lokale forhold tæt på afrejse.
- Et del-link er et øjebliksbillede: hele turen ligger i linket efter `#` og sendes ikke til nogen server.
- Kortdata © OpenStreetMap-bidragydere.
