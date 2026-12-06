/**
 * Klima og sæson pr. land (og enkelte byer, hvor landet er for stort til ét tal).
 * GROVE SKØN ud fra almindelige klimanormaler – nok til at se regntid og højsæson, ikke en vejrudsigt.
 *
 * Hver række: [temperaturer, regn, sæson, advarsel?]
 *  - temperaturer: gennemsnitlig dagtemperatur (°C) for jan…dec
 *  - regn: 12 tegn, 0 = tørt · 1 = lidt regn · 2 = en del regn · 3 = regntid/monsun
 *  - sæson: 12 tegn, H = højsæson · M = mellemsæson · L = lavsæson (påvirker prisen på overnatning)
 *  - advarsel: [tekst, 12 tegn med 1 i de måneder den gælder]
 */
export interface Climate {
  temp: number[];
  rain: number[];
  season: ('H' | 'M' | 'L')[];
  hazard?: { text: string; months: boolean[] };
}

type Row = [temp: string, rain: string, season: string, hazard?: [text: string, months: string]];

const HURRICANE: [string, string] = ['Orkansæson (værst aug–okt)', '000000011100'];
const HEAT: [string, string] = ['Ekstrem hede', '000001110000'];
const SMOKE: [string, string] = ['Røgsæson fra markafbrænding', '001100000000'];

const COUNTRIES: Record<string, Row> = {
  // Asien
  Thailand: ['32 33 34 35 34 33 32 32 32 31 31 31', '001122223210', 'HHMLLLMMLLHH'],
  Vietnam: ['28 29 31 33 33 33 33 33 32 30 29 27', '000112222210', 'HHHMLLMMLLMH'],
  Cambodja: ['31 33 34 35 34 33 32 32 32 31 30 30', '000122223310', 'HHMLLLLLLMHH'],
  Laos: ['28 31 33 35 34 33 32 31 32 31 29 27', '000122333210', 'HHMLLLLLLMHH', SMOKE],
  Malaysia: ['32 33 33 33 33 32 32 32 32 32 32 31', '222322222332', 'MMMMMMHHMLMM'],
  Singapore: ['30 31 32 32 32 31 31 31 31 31 31 30', '212222222233', 'MMMMMMHHMMMH'],
  Indonesien: ['30 30 30 31 31 30 29 30 30 31 31 30', '332110000123', 'MLLMMHHHMMLH'],
  Filippinerne: ['30 31 32 34 34 33 32 31 31 31 31 30', '100012333221', 'HHHHMLLLLLMH', ['Tyfonsæson', '000000111110']],
  Myanmar: ['32 35 37 37 34 31 30 30 31 32 32 31', '000013333210', 'HHMLLLLLLMHH'],
  Indien: ['21 24 30 36 40 39 35 34 34 33 28 23', '000001332000', 'HHHMLLLLMHHH', ['Ekstrem hede', '000110000000']],
  Nepal: ['18 20 25 28 29 29 28 28 28 26 23 19', '001123332100', 'MMHHMLLLMHHM', ['Monsun – skyer over bjergene og mudrede stier', '000001111000']],
  'Sri Lanka': ['31 31 32 32 31 30 30 30 30 30 30 30', '111233222332', 'HHHMLLMMLLMH', ['Monsun på syd- og vestkysten', '000011110000']],
  Japan: ['10 11 14 19 24 26 30 31 27 22 17 12', '112223223211', 'LLHHHMMHMHHM', ['Regntid i juni, tyfoner aug–sep', '000001011000']],
  Sydkorea: ['2 5 11 18 23 27 29 30 26 20 12 4', '001122332100', 'LLMHHMLMMHHL'],
  Kina: ['8 10 14 20 25 28 32 32 28 23 17 11', '112223232111', 'LLMHHMMMMHML'],
  Taiwan: ['19 20 22 26 29 32 33 33 31 27 24 21', '112233232111', 'MMHHMLLLMHHM', ['Tyfonsæson', '000000111000']],
  Mongoliet: ['-15 -10 -1 9 17 22 23 21 15 6 -5 -13', '000001221000', 'LLLLMHHHMLLL'],
  // Oceanien
  Australien: ['26 26 25 23 20 17 17 18 20 22 24 25', '222222111111', 'HHMMLLLLMMMH'],
  'New Zealand': ['24 24 23 20 17 15 14 15 16 18 20 22', '111122221111', 'HHHMLLLLMMMH'],
  Fiji: ['31 31 31 30 29 28 27 27 28 29 30 31', '333211111122', 'LLLMMHHHHMML', ['Cyklonsæson', '111100000011']],
  'Fransk Polynesien': ['30 30 31 30 29 28 28 28 28 29 30 30', '332211111123', 'LLLMMHHHHMML'],
  // Nordamerika
  USA: ['4 6 10 17 22 27 29 29 25 18 12 6', '111111111111', 'LLMMHHHHHHMH'],
  Canada: ['-2 -1 4 12 19 25 27 26 22 14 7 1', '111111111111', 'LLLLMHHHHMLL'],
  // Mellemamerika og Caribien
  Mexico: ['22 24 26 27 27 25 23 24 23 23 23 22', '000012333100', 'HHHHMMMLLMMH'],
  Guatemala: ['25 26 28 28 27 25 25 25 24 24 24 24', '000123333210', 'HHHHMLMMLLMH'],
  Belize: ['28 29 30 31 32 31 31 31 31 30 29 28', '110012223321', 'HHHHMLMMLLMH', HURRICANE],
  Honduras: ['30 31 33 34 33 31 31 31 31 30 30 30', '000123333210', 'HHHHMLMMLLMH', HURRICANE],
  Nicaragua: ['30 31 33 34 33 31 31 31 31 30 30 30', '000123333210', 'HHHHMLMMLLMH', HURRICANE],
  'Costa Rica': ['24 25 26 27 26 26 25 25 26 25 24 24', '000123233321', 'HHHHMLMMLLMH'],
  Panama: ['31 31 32 32 31 30 30 30 30 29 29 30', '000123333332', 'HHHHMLLLLLLH'],
  Cuba: ['26 27 28 29 30 31 32 32 31 29 28 26', '000123223210', 'HHHHMLMMLLMH', HURRICANE],
  // Sydamerika
  Colombia: ['28 28 28 27 27 27 28 28 28 27 27 27', '112332222332', 'HMMMLHHHMLLH'],
  Ecuador: ['19 19 19 19 19 19 19 20 20 19 19 19', '233321001222', 'MLLLMHHHMMML'],
  Peru: ['19 19 20 20 20 20 19 20 21 21 21 20', '333210001122', 'LLLMHHHHMMML', ['Inkastien er lukket i februar', '010000000000']],
  Bolivia: ['15 15 15 16 15 14 14 15 16 17 18 17', '332100001112', 'LLLMHHHHMMML'],
  Chile: ['30 30 27 23 18 15 15 17 19 23 26 29', '000012221000', 'HHMMLLMLMMHH'],
  Argentina: ['30 29 26 23 19 16 15 17 19 22 26 29', '111111111111', 'HHMMLLMLMHHH'],
  Brasilien: ['30 31 30 28 26 25 25 26 25 26 28 29', '222211111122', 'HHMMLLLLLMMH'],
  Uruguay: ['28 27 25 22 18 15 14 16 17 20 23 26', '111111111111', 'HHMMLLLLMMHH'],
  // Afrika
  Sydafrika: ['26 27 25 23 20 18 18 18 19 21 24 25', '000122221100', 'HHHMLLLLMMHH'],
  Namibia: ['30 29 28 27 24 21 21 24 28 30 30 31', '121000000001', 'LLMMMHHHHHML'],
  Zimbabwe: ['29 29 29 29 27 24 25 28 32 33 32 30', '332100000012', 'LLMHHHHHHMLL', ['Meget varmt, og vandfaldet er lavt', '000000000110']],
  Kenya: ['25 26 25 24 22 21 21 21 24 24 23 24', '112321000121', 'HHMLLMHHHMLH'],
  Tanzania: ['32 32 32 30 29 28 28 28 29 30 31 31', '112331111122', 'HHMLLMHHHMMH'],
  Marokko: ['18 20 23 25 29 33 37 37 32 28 23 19', '111100000111', 'MMHHHMMMMHMH', ['Ekstrem hede inde i landet', '000000110000']],
  Egypten: ['19 21 24 28 32 34 35 35 33 30 25 21', '000000000000', 'HHHMLLLLMHHH', HEAT],
  // Mellemøsten
  'Forenede Arabiske Emirater': ['24 25 29 33 38 40 41 41 39 35 30 26', '000000000000', 'HHHMLLLLLMHH', ['Ekstrem hede', '000011111000']],
  Tyrkiet: ['9 9 12 17 22 27 29 29 26 20 15 11', '221110001122', 'LLMHHHHHHHML'],
  Jordan: ['13 14 18 23 28 31 32 32 31 27 20 15', '111000000011', 'LLHHHMLLMHHM', ['Ekstrem hede i ørkenen', '000000110000']],
  Israel: ['18 19 21 24 27 29 31 31 30 28 24 20', '221000000012', 'MMHHHMHHMHMM'],
  // Europa
  Danmark: ['2 3 6 11 16 19 21 21 17 12 7 4', '111111111111', 'LLLMMHHHMLLM'],
  Storbritannien: ['8 9 11 14 18 21 23 23 20 16 11 9', '111111111111', 'LLMMMHHHMMLM'],
  Frankrig: ['8 9 13 16 20 23 26 25 21 16 11 8', '111111111111', 'LLMMHHHHMMLM'],
  Spanien: ['15 16 19 21 24 28 31 31 28 23 18 15', '111110000111', 'LLMMHHHHHMLL'],
  Portugal: ['15 16 19 20 22 26 28 28 27 23 18 15', '221110000122', 'LLMMHHHHHMLL'],
  Italien: ['12 13 16 19 23 28 31 31 27 22 16 13', '111111001111', 'LLMHHHHHHMLL'],
  Grækenland: ['13 14 17 20 25 30 33 33 29 24 19 15', '111100000011', 'LLLMHHHHHMLL', ['Hedebølger', '000000110000']],
  Tyskland: ['3 5 9 14 19 22 24 24 19 14 8 4', '111111111111', 'LLLMMHHHMMLM'],
  Tjekkiet: ['2 4 9 15 20 23 25 25 20 14 7 3', '111111111111', 'LLLMMHHHMMLM'],
  Ungarn: ['2 5 11 17 22 25 28 27 22 16 8 3', '111111111111', 'LLLMMHHHMMLM'],
  Island: ['2 3 3 6 10 13 14 14 11 7 4 3', '222111112222', 'LLLLMHHHMLLL', ['Mørke og storme – mange veje lukket', '110000000011']],
  Norge: ['0 0 4 9 15 19 21 20 15 9 4 1', '111111111111', 'LLLLMHHHMLLL'],
  Sverige: ['1 1 4 10 16 20 22 21 16 10 5 2', '111111111111', 'LLLLMHHHMLLL'],
  Nederlandene: ['6 7 10 14 18 20 23 22 19 15 10 7', '111111111111', 'LLMHHHHHMMLL'],
  Kroatien: ['12 13 15 18 23 27 30 30 26 21 16 12', '111111001111', 'LLLMMHHHMLLL'],
  Polen: ['1 3 8 14 19 22 24 24 19 13 7 2', '111111111111', 'LLLMMHHHMLLL'],
};

COUNTRIES['Amerikas Forenede Stater'] = COUNTRIES.USA;
COUNTRIES.Holland = COUNTRIES.Nederlandene;

/** Byer der har et andet klima end resten af landet. Nøgle: "By|Land". */
const CITIES: Record<string, Row> = {
  'Chiang Mai|Thailand': ['29 32 35 36 34 32 31 31 31 31 30 28', '000122233100', 'HHLLLLMMLMHH', SMOKE],
  'Koh Phangan|Thailand': ['30 31 32 33 33 32 32 32 32 31 30 29', '100011112332', 'HHHMMMHHMLLM'],
  'Hanoi|Vietnam': ['20 21 23 28 32 33 33 32 31 29 26 22', '001123332100', 'MMHHMLLLMHHM'],
  'Hoi An|Vietnam': ['25 26 29 31 33 34 34 34 32 29 27 25', '100011113332', 'MHHHHMMMLLLM', ['Tyfoner og oversvømmelser', '000000001110']],
  'Ho Chi Minh-byen|Vietnam': ['32 33 34 35 34 32 32 32 31 31 31 31', '000122222210', 'HHHMLLLLLLMH'],
  'Canggu, Bali|Indonesien': ['30 30 30 31 31 30 29 30 30 31 31 30', '332110000123', 'MLLMMHHHMMLH'],
  'Mumbai|Indien': ['31 31 32 33 34 32 30 29 30 33 33 32', '000003333100', 'HHHMLLLLLMHH', ['Monsun', '000001111000']],
  'Goa|Indien': ['32 32 32 33 33 30 29 29 30 32 34 33', '000003333100', 'HHMLLLLLLMHH', ['Monsun – mange strandbarer lukket', '000001111000']],
  'Jaipur|Indien': ['22 25 31 37 40 39 34 32 33 33 29 24', '000001221000', 'HHHMLLLLMHHH', ['Ekstrem hede', '000110000000']],
  'Ella|Sri Lanka': ['24 25 26 26 25 24 23 24 24 24 23 23', '211222222332', 'HHHMLLMMLLMH'],
  'Beijing|Kina': ['2 5 13 21 27 31 31 30 26 19 10 3', '000011331000', 'LLMHHMMMHHML'],
  'Hongkong|Kina': ['19 19 22 26 29 31 32 32 31 28 25 21', '001233333100', 'HMMMLLLLLHHH', ['Tyfonsæson', '000001111100']],
  'Shanghai|Kina': ['8 10 14 20 25 28 32 32 28 23 17 11', '112223232111', 'LLMHHMMMMHML', ['Tyfoner ved kysten', '000000111000']],
  'Melbourne|Australien': ['26 26 24 20 17 14 13 15 17 19 22 24', '111111111111', 'HHMMLLLLMMMH'],
  'Brisbane|Australien': ['30 29 28 27 24 22 21 23 25 27 28 29', '222111100112', 'HMMMMMMMMMMH'],
  'Cairns|Australien': ['31 31 30 29 27 26 25 26 28 29 31 31', '333211000012', 'LLLMMHHHHHML', ['Regntid, cykloner og giftige gopler', '111000000011']],
  'Perth|Australien': ['31 32 30 26 22 19 18 19 20 23 27 29', '000122221100', 'HHMMLLLLMMHH'],
  'Queenstown|New Zealand': ['22 22 19 15 11 8 7 9 12 15 18 20', '111111111111', 'HHMMLHHHMMMH'],
  'Los Angeles|USA': ['20 20 21 23 24 26 29 30 29 26 23 20', '111000000001', 'MMMMMHHHMMMM', ['Risiko for skovbrande', '000000001110']],
  'San Francisco|USA': ['14 16 17 18 19 21 21 22 23 21 17 14', '222100000012', 'LLMMMHHHHMML'],
  'Las Vegas|USA': ['14 17 21 26 32 38 41 40 35 27 19 14', '000000000000', 'MMHHHMLLMHHM', HEAT],
  'Miami|USA': ['24 25 26 28 30 32 32 32 31 29 27 25', '000123223210', 'HHHMLLLLLLMH', HURRICANE],
  'Honolulu|USA': ['27 27 27 28 29 30 31 31 31 30 28 27', '111100000111', 'HHMMMHHHLLMH'],
  'Vancouver|Canada': ['7 8 11 14 18 21 23 24 20 14 9 6', '322111001233', 'LLLMMHHHMLLL'],
  'Oaxaca|Mexico': ['28 30 32 33 32 29 28 28 27 27 27 27', '000012333100', 'HHHHMMMLLMMH'],
  'Cancún|Mexico': ['28 29 30 31 32 32 33 33 32 31 29 28', '100012112311', 'HHHHMMHHLLMH', HURRICANE],
  'Tulum|Mexico': ['28 29 30 31 32 32 33 33 32 31 29 28', '100012112311', 'HHHHMMHHLLMH', HURRICANE],
  'Bogotá|Colombia': ['19 19 19 19 19 18 18 18 18 18 19 19', '112332222332', 'HMMMLHHHMLLH'],
  'Cartagena|Colombia': ['31 31 31 32 32 32 32 32 32 31 31 31', '000122222321', 'HHHMLMHMLLMH'],
  'Galápagos|Ecuador': ['29 30 31 30 28 26 25 24 24 25 26 27', '111100000000', 'HMMMMHHHLLMH'],
  'Lima|Peru': ['27 28 27 25 22 20 19 18 19 20 22 25', '000000000000', 'HHHMMLLLMMMH', ['Grå og diset himmel (garúa)', '000001111100']],
  'Uyuni|Bolivia': ['17 17 16 14 10 7 7 9 12 15 17 18', '332100000012', 'HHMMMHHHMMMH', ['Isnende kolde nætter', '000001110000']],
  'Mendoza|Argentina': ['32 30 27 22 18 15 14 17 20 24 28 31', '111000000011', 'HHHMLLLLMMHH'],
  'El Calafate|Argentina': ['19 19 16 12 7 4 3 5 9 13 16 18', '000000000000', 'HHHMLLLLLMHH', ['Lavsæson – mange vandreruter og hoteller lukket', '000011110000']],
  'São Paulo|Brasilien': ['28 29 28 26 24 23 23 24 25 26 27 28', '332110001223', 'HMMMLLLLMMMH'],
  'Florianópolis|Brasilien': ['29 29 28 26 23 21 20 21 21 23 25 28', '222111111122', 'HHMMLLLLLMMH'],
  'Johannesburg|Sydafrika': ['26 26 24 22 19 17 17 20 24 25 25 26', '222100000122', 'MMMMMHHHHMMH'],
};

function parse(row: Row): Climate {
  const [t, r, s, h] = row;
  return {
    temp: t.split(' ').map(Number),
    rain: [...r].map(Number),
    season: [...s] as Climate['season'],
    hazard: h && { text: h[0], months: [...h[1]].map((c) => c === '1') },
  };
}

const cache = new Map<string, Climate | null>();

/** Klima for et sted: byen hvis den har sin egen række, ellers landet. null hvis vi ikke har data. */
export function climateFor(name: string, country: string): Climate | null {
  const key = `${name}|${country}`;
  if (cache.has(key)) return cache.get(key)!;
  const row = CITIES[key] ?? COUNTRIES[country];
  const c = row ? parse(row) : null;
  cache.set(key, c);
  return c;
}

/** Lande vi har klimadata for – bruges af AI'en. */
export const CLIMATE_COUNTRIES = Object.keys(COUNTRIES);
