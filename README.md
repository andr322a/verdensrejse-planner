# 🌍 Verdensrejse-planner

**Brug den her:** https://andr322a.github.io/verdensrejse-planner/

Dashboard til at planlægge en jordomrejse: ruten på et verdenskort, budget, tidslinje og
flere gemte versioner af turen. Se den fulde plan i [PLAN.md](PLAN.md).

## Funktioner
- 🌍 Globus i planetarium-stil med animerede flyruter – eller et fladt kort
- Automatisk prisberegning ud fra sted, afstand og rejsestil (Backpacker / Mellem / Komfort);
  alle tal kan overskrives og sættes tilbage til beregnet
- ✨ Rejse-AI (Claude Haiku), der kan svare på spørgsmål og ændre turen for dig – med fortryd
- Verdenskort med nummererede stop, flyruter som storcirkler og bus/tog/båd som linjer
- Tilføj destinationer fra et katalog med ~100 byer og vejledende priser, eller søg frit via OpenStreetMap
- Redigér nætter, transport, overnatning, dagligt forbrug, oplevelser og noter for hvert stop
- Træk-og-slip (eller ↑/↓) for at ændre rækkefølgen
- Budget: samlet pris, budget tilbage, fordeling på kategorier, pris pr. stop og tabelvisning
- Tidslinje med datoer for hvert stop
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

## Godt at vide
- Turene gemmes i browserens `localStorage` – kun på den enhed og i den browser. Brug
  **⋯ → Eksportér tur** til backup eller for at flytte en tur til en anden enhed.
- Priserne er grove skøn for en budget-rejsende i DKK. Ret dem, når du kender de rigtige priser.
- Kortdata © OpenStreetMap-bidragydere.
