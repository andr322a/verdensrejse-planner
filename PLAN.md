# Plan: Verdensrejse-planner 🌍

Et dashboard hvor man kan planlægge en jordomrejse i 2027: vælge destinationer,
se ruten på et verdenskort, styre budgettet og gemme flere versioner af turen.

## 1. Mål

| Mål | Hvad det betyder i praksis |
|---|---|
| **Overblik** | Hele ruten på et verdenskort med nummererede stop og fly-/rutelinjer. |
| **Nem at ændre** | Tilføj, fjern, flyt og redigér stop på få sekunder. Tal opdateres med det samme. |
| **Budget** | Se samlet pris, pris pr. kategori, pr. stop og pr. dag – og hvor meget der er tilbage af budgettet. |
| **Tidslinje** | Hvornår han er hvor, hvor mange dage turen varer, og hvornår han er hjemme. |
| **Gemte ture** | Flere ture side om side ("Plan A – Asien først", "Plan B – Sydamerika først"), auto-gem, eksport/import. |
| **Kræver intet setup** | Åbnes i browseren. Ingen login, ingen server, gratis hosting. |

## 2. Brugerflow

1. Åbn siden → hans fem planer fra regnearket (Tur 1, 2, 2B, 3 og 4, afrejse 1. august 2027) er klar.
2. Opret ny tur (eller dupliker eksemplet) → sæt navn, startdato, budget og hjemby.
3. Tilføj stop: søg i listen over ~100 populære backpacker-byer (med vejledende priser)
   eller søg en hvilken som helst by på kortet.
4. For hvert stop: antal nætter, transport dertil (fly/bus/tog/båd), transportpris,
   overnatning pr. nat, dagligt forbrug, oplevelser og noter.
5. Træk stop op/ned for at ændre rækkefølgen – kort, budget og tidslinje følger med.
6. Alt gemmes automatisk i browseren. Eksportér som fil for backup eller for at sende
   turen til storebror.

## 3. Funktioner

### MVP (version 1 – bygget i dette repo)
- **Verdenskort** (Leaflet + OpenStreetMap/CARTO): nummererede markører, buede
  "flyruter" (storcirkler), korrekt håndtering af datolinjen over Stillehavet,
  klik på et stop for at redigere det.
- **Stop-liste**: tilføj / slet / flyt (træk-og-slip og pile), redigér alle felter inline.
- **Søg destination**: indbygget katalog med vejledende priser + fri søgning via
  OpenStreetMap (Nominatim).
- **Nøgletal**: samlet pris, budget tilbage, antal dage, lande, kontinenter, km.
- **Budget**: fordeling pr. kategori (transport, overnatning, mad & dagligt,
  oplevelser, faste udgifter) og pris pr. stop, med hover-detaljer og tabelvisning.
- **Faste udgifter**: forsikring, vaccinationer, udstyr, visum m.m. (redigerbar liste).
- **Tidslinje**: datoer for hvert stop beregnet ud fra startdato + nætter.
- **Gemte ture**: flere ture, skift mellem dem, omdøb, dupliker, slet,
  eksport/import som JSON. Auto-gem i `localStorage`.
- **Lys/mørk tilstand** og fungerer på mobil.

### Version 1.1 – globus og smart prisberegning ✅
- **Planetarium-globus** (globe.gl + three.js): mørk stjernehimmel, lysende atmosfære,
  lande tegnet som prikker, animerede flyruter i buer, besøgte lande lyser op, pulserende
  ring om det valgte stop, og globussen drejer selv hen til stoppet. Skift mellem
  🌍 Globus og 🗺️ Kort. Globussen indlæses først, når den vises.
- **Automatisk prisberegning** (`lib/estimate.ts`) – se afsnit 7.
- **Rejsestil**: 🎒 Backpacker / 🏨 Mellem / ✨ Komfort – alle beregnede priser skalerer med.
- **Auto eller manuel pr. felt**: beregnede felter er mærket `AUTO`. Retter han et tal,
  bliver det hans eget og holder; "↺ beregn" sætter det tilbage. "Beregn alle priser igen"
  nulstiller hele turen.
- **Prisniveau** ($ / $$ / $$$) ved hvert stop.

### Version 1.2 – Rejse-AI (Claude Haiku) ✅
- **Chat-assistent** (knappen ✨ Rejse-AI) drevet af `claude-haiku-5-5`, som kan svare på
  spørgsmål og **ændre turen**: tilføje, fjerne og flytte stop, rette nætter/transport/noter,
  budget, afrejsedato, rejsestil og faste udgifter.
- Værktøjer i `lib/agentTools.ts`, loop i `lib/agent.ts` (Messages API med tool use direkte
  fra browseren). AI'en ser altid den aktuelle tur og får den opdaterede tur tilbage efter
  hver ændring. Priser beregnes stadig af prisberegneren – AI'en sætter kun priser, man selv nævner.
- Alle ændringer vises som små linjer i chatten, og **↶ Fortryd** sætter turen tilbage.
- Kræver en API-nøgle fra Claude Console, som gemmes kun i browseren. Alternativt en
  proxy-URL + adgangskode, så nøglen ligger på en server (se version 2).

### Version 2 – AI-proxy ✅ (bygget, ikke deployet endnu)
- **Cloudflare Worker** i `worker/`, så Rejse-AI virker uden API-nøgle i browseren.
  Browseren kalder workeren (`POST /v1/messages`), som sætter nøglen på og sender videre til
  Anthropic. Nøglen og adgangskoden er wrangler-hemmeligheder (`ANTHROPIC_API_KEY`, `ACCESS_CODE`).
- **Adgangskode**: feltet "Adgangskode" i Rejse-AI'ens indstillinger sendes som `x-access-code`.
  Forkert eller manglende kode → 401 og en dansk fejlbesked i chatten.
- **Loft over forbrug**: kun `claude-haiku-5-5`, højst 16.000 output-tokens pr. svar og 1 MB pr.
  forespørgsel. Det samlede månedlige loft sættes på API-nøglen i Claude Console.
- **CORS**: kun `https://andr322a.github.io` og `localhost:5173`/`5174`. Browserens egne headere
  (`x-api-key`, `x-stainless-*`, cookies) sendes ikke videre.
- **Test**: enhedstests med falsk `fetch` (`worker/test/index.test.ts`, `npm test`) og en falsk
  Anthropic-server til `wrangler dev` (`worker/test/mock-anthropic.mjs`).
- **Mangler**: deploy med brugerens Cloudflare-konto – trin i README ("AI-proxy").

### Version 2.1 – sæson & vejr og del-link ✅
- **Vejr pr. stop** (`data/climate.ts`, `lib/weather.ts`): temperatur, regn og høj-/lavsæson for
  ~65 lande og ~35 byer med eget klima. Hvert stop viser fx "☀️ 31°" i listen og en vejrboks med
  advarsler (regntid, monsun, orkaner, tyfoner, hede, kulde) og bedste rejsetid.
- **Tidslinjen** får en vejrstribe (godt / OK / pas på) og en liste over stop med vejradvarsler.
- **Sæson i prisen**: overnatning +15 % i højsæson og −10 % i lavsæson (vægtet pr. nat).
- **Rejse-AI** ser vejret for hvert stop og har værktøjet `get_climate` (måned for måned).
- **Del-link** (`lib/share.ts`): "🔗 Del" pakker turen ind i linkets `#tur=…` (komprimeret,
  ca. 1–2 KB for 16 stop). Modtageren ser turen skrivebeskyttet og kan "Gem som min tur".
  Turen ligger kun i linket – intet sendes til en server – og data fra linket renses før brug.

### Globus: grænser og hovedstæder ✅
- Landegrænser og kystlinjer tegnes som lysende linjer oven på prikkerne (`topojson` mesh, så
  hver grænse kun tegnes én gang).
- ~190 hovedstæder (`data/capitals.ts`) som små prikker; navnene vises, når man zoomer ind.
  Hovedstæder, der ligger oven i et stop på ruten, skjules, så nålene ikke dækkes.

### Standardplaner ✅
- `data/plans.ts`: Tur 1, Tur 2, Tur 2B, Tur 3 og Tur 4 fra regnearket, med afrejse 1/8-2027.
  Hver måned i arket er fordelt på 1–4 byer i landet, så nætterne passer med kalenderen.
  "Sydamerika grupperejse" er lagt ind som en typisk rute (Lima → Cusco → La Paz → Uyuni →
  Santiago → El Calafate → Buenos Aires → Rio – omvendt i Tur 3); "Hjem og holde sommerferie"
  er et stop i København uden udgifter til bolig og mad. Budget 200.000 kr. pr. plan.
- Nye besøgende får planerne som standard. Har man allerede gemte ture, lægges planerne til
  én gang (`plansAdded` i gemt tilstand) – egne ture røres ikke.

### UI/UX-forbedringer ✅
- **Fortryd og egne dialoger** (`components/Feedback.tsx`): sletning af stop, ture og faste
  udgifter sker med det samme og viser en besked med "↶ Fortryd". Browserens grå
  confirm/prompt/alert-bokse er erstattet af dialoger og beskeder i sidens eget design.
- **Landeflag** (`data/countryInfo.ts`: dansk navn ↔ navn i kortdata ↔ ISO-kode) ved stop i
  ruten, tidslinjen, budgettet og kataloget.
- **Klik på et land** (`components/CountryCard.tsx`): et usynligt lag af landeflader over prikkerne
  fanger klik; landet under musen får en lys kant. Kortet viser hovedstad, prisniveau, vejr for
  hver måned (turens måneder er markeret), bedste rejsetid og knapper til at tilføje byer som stop.
- **▶ Afspil turen**: kameraet flyver fra hjemby til hvert stop og hjem igen (2,6 s pr. stop) med
  en tekst om stop, datoer og vejr. Stopper, når man trækker i globussen eller trykker Stop.
- **Hjælp ved overskredet budget** (`Budget.tsx`): største kategori, dyreste stop og op til fire
  spareforslag regnet præcist igennem (færre nætter de dyreste steder eller billigere rejsestil),
  hver med en "Gør det"-knap – plus en knap, der åbner Rejse-AI med spørgsmålet skrevet ind.

### Version 2 (næste skridt)
- **Synk mellem enheder** (telefon ↔ computer) – fx Supabase eller Firebase med
  simpelt login, så turene ikke kun ligger i én browser.
- **Offline-app + udgifter undervejs**: læg siden på hjemmeskærmen, registrér hvad du bruger.
- **Valuta**: vis priser i DKK, EUR eller USD med live vekselkurser.
- **Pakkeliste og tjekliste** (pas, visum, vaccinationer, forsikring) pr. land.

### Version 3 (idéer)
- Rigtige flypriser via et fly-API (fx Kiwi/Skyscanner) i stedet for skøn.
- Rejsedagbog: billeder og noter undervejs, så planen bliver til et minde.
- CO₂-beregning pr. rute.

## 4. Datamodel

```ts
Trip {
  id, name, startDate, budget, currency: 'DKK',
  home: { name, country, lat, lng },
  style: 'budget' | 'mellem' | 'komfort',
  returnTransport, returnCost,        // hjemrejsen fra sidste stop
  manualReturn?: { transport?, cost? },
  stops: Stop[],
  fixedCosts: { id, label, amount }[],
  createdAt, updatedAt
}

Stop {
  id, name, country, region, lat, lng,
  nights,
  transport: 'fly' | 'bus' | 'tog' | 'baad' | 'bil' | 'andet',  // transport TIL stoppet
  transportCost,
  accommodationPerNight, dailySpend, activitiesCost,
  notes,
  manual?: { transport?, transportCost?, accommodationPerNight?, dailySpend?, activitiesCost? }
  // felter uden manual-flag beregnes automatisk
}
```

Afledte tal (beregnes, gemmes ikke): datoer, total pris, kategorier, km, lande.
Lagring: `localStorage["verdensrejse.v1"] = { trips: Trip[], activeTripId }`,
med et `version`-felt så formatet kan migreres senere.

## 5. Teknik

| Valg | Hvorfor |
|---|---|
| **Vite + React + TypeScript** | Hurtigt, moderne, nemt at bygge videre på. |
| **Leaflet + OpenStreetMap** | Gratis, ingen API-nøgle, solidt fladt verdenskort. |
| **Anthropic SDK + Claude Haiku 5.5** | Billig og hurtig model til chat med værktøjer; kører direkte fra den statiske side. |
| **globe.gl (three.js)** | 3D-globus i planetarium-stil; landegrænser fra `world-atlas`, ingen billedfiler. |
| **localStorage + JSON-eksport** | Ingen backend i v1; data ejes af brugeren. |
| **Ingen chart-bibliotek** | Budgetgrafer i ren SVG/CSS – færre afhængigheder. |
| **GitHub Pages** | Gratis hosting; workflow ligger i `.github/workflows/deploy.yml`. |
| **Cloudflare Workers** | Gratis AI-proxy (100.000 kald/dag), så API-nøglen ikke ligger i browseren. |

### Mappestruktur
```
src/
  App.tsx              layout og tilstand
  types.ts             datamodel
  data/places.ts       katalog med byer og vejledende priser
  data/countries.ts    prisniveau pr. land
  data/climate.ts      temperatur, regn og sæson pr. land og by
  data/capitals.ts     hovedstæder til orientering på globussen
  data/countryInfo.ts  landenavne, ISO-koder og flag
  data/plans.ts        standardplanerne Tur 1–4 fra regnearket
  data/sample.ts       hjemby, faste udgifter og tom tur
  lib/storage.ts       gem/indlæs/eksport/import
  lib/calc.ts          budget, datoer, afstande (bruger beregnede eller manuelle værdier)
  lib/estimate.ts      prisberegner: ophold, fly, bus/tog, rejsestil
  lib/agent.ts         Rejse-AI: samtale-loop med Claude Haiku
  lib/agentTools.ts    værktøjer AI'en bruger til at læse og ændre turen
  lib/weather.ts       vejr for et ophold, advarsler, bedste rejsetid, sæsonfaktor
  lib/share.ts         del-link: pak turen ind i #tur=… og læs den igen
  lib/geo.ts           storcirkler og datolinje
  components/Feedback.tsx     beskeder med Fortryd og dialoger
  components/CountryCard.tsx  kortet, der vises når man klikker på et land
  components/          Kort, StopListe, Budget, Tidslinje, TurVælger, ...
worker/
  src/index.ts         AI-proxy (Cloudflare Worker): adgangskode, grænser, CORS, videresendelse
  src/config.ts        tilladt model, max_tokens, maks. størrelse, tilladte origins
  test/                enhedstests + falsk Anthropic-server til lokal test
  wrangler.toml        Cloudflare-opsætning (hemmeligheder sættes med wrangler secret put)
```

## 6. Milepæle

| # | Milepæl | Status |
|---|---|---|
| 1 | Plan + repo | ✅ |
| 2 | Kort, rute og stop-liste | ✅ |
| 3 | Budget, nøgletal og tidslinje | ✅ |
| 4 | Gemte ture + eksport/import | ✅ |
| 5 | Deploy til GitHub Pages | ✅ https://andr322a.github.io/verdensrejse-planner/ |
| 6 | Globus i planetarium-stil + automatisk prisberegning | ✅ |
| 7 | Rejse-AI med Claude Haiku, der kan ændre turen | ✅ |
| 8 | Version 2: AI-proxy (Cloudflare Worker med adgangskode) | ✅ bygget · ⏳ deploy |
| 9 | Sæson & vejr pr. stop + del-link | ✅ |
| 10 | Synk mellem enheder, offline-app | ⏳ |

## 7. Sådan beregnes priserne

Alle tal er **grove skøn** i DKK – et udgangspunkt, ikke et tilbud.

| Hvad | Beregning |
|---|---|
| **Overnatning & mad** | Byens prisniveau fra kataloget → ellers landets (`countries.ts`) → ellers verdensdelens. Ganges med rejsestil (overnatning ×1 / ×2,2 / ×4, mad ×1 / ×1,5 / ×2,3). |
| **Sæson** | Overnatning ×1,15 i højsæson og ×0,9 i lavsæson, vægtet efter hvor mange nætter der falder i hver måned (`climate.ts`). |
| **Fly** | `(300 kr. + 0,45 kr./km) × regionsfaktor × rejsestil`. Regionsfaktor: lavprisfly i Asien ×0,8 og Europa ×0,75, indenrigs i Nordamerika ×0,9, Afrika ×1,2, Stillehavet til Sydamerika ×1,15. Rejsestil ×1 / ×1,15 / ×1,5. |
| **Bus/tog/båd/bil** | km × pris pr. km i verdensdelen (Asien 0,20 … Europa 0,70 kr./km), tog ×1,2, båd ×1,5, bil ×2. Mindst 60 kr. |
| **Transportform** | Foreslås automatisk: under 750 km i samme verdensdel → bus (tog i Europa), ellers fly. |
| **Oplevelser** | ca. 35 % af det daglige forbrug pr. nat. |
| **Hjemrejse** | Som fly/bus fra sidste stop til hjembyen. |

Når rækkefølgen ændres, beregnes afstande og transportpriser automatisk igen.
