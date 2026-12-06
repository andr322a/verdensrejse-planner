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

1. Åbn siden → et eksempel-tur er klar, så han kan se, hvordan det virker.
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

### Version 2 (næste skridt)
- **Synk mellem enheder** (telefon ↔ computer) – fx Supabase eller Firebase med
  simpelt login, så turene ikke kun ligger i én browser.
- **Del-link**: turen pakket ind i et link, som storebror/forældre kan åbne skrivebeskyttet.
- **Valuta**: vis priser i DKK, EUR eller USD med live vekselkurser.
- **Pakkeliste og tjekliste** (pas, visum, vaccinationer, forsikring) pr. land.
- **Visum- og sæsoninfo** pr. land (regntid, bedste rejsetid).

### Version 3 (idéer)
- Flypris-opslag via et fly-API.
- Rejsedagbog: billeder og noter undervejs, så planen bliver til et minde.
- CO₂-beregning pr. rute.

## 4. Datamodel

```ts
Trip {
  id, name, startDate, budget, currency: 'DKK',
  home: { name, country, lat, lng },
  returnTransport, returnCost,        // hjemrejsen fra sidste stop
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
  notes
}
```

Afledte tal (beregnes, gemmes ikke): datoer, total pris, kategorier, km, lande.
Lagring: `localStorage["verdensrejse.v1"] = { trips: Trip[], activeTripId }`,
med et `version`-felt så formatet kan migreres senere.

## 5. Teknik

| Valg | Hvorfor |
|---|---|
| **Vite + React + TypeScript** | Hurtigt, moderne, nemt at bygge videre på. |
| **Leaflet** | Gratis, ingen API-nøgle, solidt verdenskort. |
| **localStorage + JSON-eksport** | Ingen backend i v1; data ejes af brugeren. |
| **Ingen chart-bibliotek** | Budgetgrafer i ren SVG/CSS – færre afhængigheder. |
| **GitHub Pages** | Gratis hosting; workflow ligger i `.github/workflows/deploy.yml`. |

### Mappestruktur
```
src/
  App.tsx              layout og tilstand
  types.ts             datamodel
  data/places.ts       katalog med byer og vejledende priser
  data/sample.ts       eksempel-tur
  lib/storage.ts       gem/indlæs/eksport/import
  lib/calc.ts          budget, datoer, afstande
  lib/geo.ts           storcirkler og datolinje
  components/          Kort, StopListe, Budget, Tidslinje, TurVælger, ...
```

## 6. Milepæle

| # | Milepæl | Status |
|---|---|---|
| 1 | Plan + repo | ✅ |
| 2 | Kort, rute og stop-liste | ✅ |
| 3 | Budget, nøgletal og tidslinje | ✅ |
| 4 | Gemte ture + eksport/import | ✅ |
| 5 | Deploy til GitHub Pages | ✅ https://andr322a.github.io/verdensrejse-planner/ |
| 6 | Version 2: synk mellem enheder, del-link | ⏳ |

## 7. Note om priser

Priserne i kataloget er **grove skøn** for en budget-backpacker (hostel/billigt
hotel, lokal mad) i DKK. De er tænkt som udgangspunkt – tjek altid aktuelle priser
og ret tallene på det enkelte stop.
