import type { Place } from '../types';

/**
 * Katalog med populære backpacker-destinationer.
 * bed = vejledende pris pr. nat (hostel/billigt hotel), day = mad, lokal transport m.m. pr. dag.
 * Alle priser er GROVE SKØN i DKK – ret dem på det enkelte stop.
 */
export interface CatalogPlace extends Place {
  bed: number;
  day: number;
}

type Row = [name: string, country: string, region: string, lat: number, lng: number, bed: number, day: number];

const rows: Row[] = [
  // Sydøstasien
  ['Bangkok', 'Thailand', 'Asien', 13.756, 100.502, 90, 200],
  ['Chiang Mai', 'Thailand', 'Asien', 18.788, 98.985, 70, 160],
  ['Phuket', 'Thailand', 'Asien', 7.88, 98.392, 100, 220],
  ['Koh Phangan', 'Thailand', 'Asien', 9.731, 100.013, 90, 200],
  ['Krabi', 'Thailand', 'Asien', 8.086, 98.906, 90, 190],
  ['Hanoi', 'Vietnam', 'Asien', 21.028, 105.854, 60, 160],
  ['Hoi An', 'Vietnam', 'Asien', 15.88, 108.338, 70, 160],
  ['Ho Chi Minh-byen', 'Vietnam', 'Asien', 10.823, 106.63, 70, 170],
  ['Siem Reap', 'Cambodja', 'Asien', 13.367, 103.844, 50, 150],
  ['Phnom Penh', 'Cambodja', 'Asien', 11.556, 104.928, 60, 160],
  ['Luang Prabang', 'Laos', 'Asien', 19.886, 102.135, 70, 160],
  ['Vientiane', 'Laos', 'Asien', 17.975, 102.633, 70, 160],
  ['Kuala Lumpur', 'Malaysia', 'Asien', 3.139, 101.687, 90, 180],
  ['Penang', 'Malaysia', 'Asien', 5.414, 100.329, 90, 170],
  ['Singapore', 'Singapore', 'Asien', 1.352, 103.82, 220, 350],
  ['Canggu, Bali', 'Indonesien', 'Asien', -8.648, 115.138, 100, 200],
  ['Ubud, Bali', 'Indonesien', 'Asien', -8.507, 115.263, 90, 180],
  ['Gili Trawangan', 'Indonesien', 'Asien', -8.35, 116.038, 110, 210],
  ['Manila', 'Filippinerne', 'Asien', 14.6, 120.984, 100, 180],
  ['El Nido', 'Filippinerne', 'Asien', 11.196, 119.407, 120, 220],
  // Sydasien
  ['New Delhi', 'Indien', 'Asien', 28.614, 77.209, 60, 130],
  ['Jaipur', 'Indien', 'Asien', 26.912, 75.787, 60, 120],
  ['Mumbai', 'Indien', 'Asien', 19.076, 72.878, 80, 150],
  ['Goa', 'Indien', 'Asien', 15.299, 74.124, 70, 150],
  ['Kathmandu', 'Nepal', 'Asien', 27.717, 85.324, 50, 130],
  ['Pokhara', 'Nepal', 'Asien', 28.209, 83.985, 50, 120],
  ['Colombo', 'Sri Lanka', 'Asien', 6.927, 79.861, 90, 170],
  ['Ella', 'Sri Lanka', 'Asien', 6.867, 81.046, 80, 150],
  // Østasien
  ['Tokyo', 'Japan', 'Asien', 35.676, 139.65, 250, 350],
  ['Kyoto', 'Japan', 'Asien', 35.012, 135.768, 230, 320],
  ['Osaka', 'Japan', 'Asien', 34.694, 135.502, 220, 320],
  ['Seoul', 'Sydkorea', 'Asien', 37.567, 126.978, 200, 300],
  ['Beijing', 'Kina', 'Asien', 39.904, 116.407, 150, 230],
  ['Shanghai', 'Kina', 'Asien', 31.23, 121.474, 170, 260],
  ['Hongkong', 'Kina', 'Asien', 22.32, 114.169, 250, 350],
  ['Taipei', 'Taiwan', 'Asien', 25.033, 121.565, 170, 250],
  // Oceanien
  ['Sydney', 'Australien', 'Oceanien', -33.869, 151.209, 280, 380],
  ['Melbourne', 'Australien', 'Oceanien', -37.814, 144.963, 270, 370],
  ['Brisbane', 'Australien', 'Oceanien', -27.47, 153.026, 250, 350],
  ['Cairns', 'Australien', 'Oceanien', -16.919, 145.771, 220, 330],
  ['Perth', 'Australien', 'Oceanien', -31.95, 115.861, 260, 360],
  ['Auckland', 'New Zealand', 'Oceanien', -36.849, 174.763, 250, 370],
  ['Wellington', 'New Zealand', 'Oceanien', -41.287, 174.776, 250, 360],
  ['Queenstown', 'New Zealand', 'Oceanien', -45.031, 168.663, 260, 380],
  ['Nadi', 'Fiji', 'Oceanien', -17.776, 177.436, 180, 280],
  // Nordamerika
  ['New York', 'USA', 'Nordamerika', 40.713, -74.006, 450, 450],
  ['Los Angeles', 'USA', 'Nordamerika', 34.052, -118.244, 380, 400],
  ['San Francisco', 'USA', 'Nordamerika', 37.775, -122.419, 400, 420],
  ['Las Vegas', 'USA', 'Nordamerika', 36.17, -115.14, 250, 350],
  ['Miami', 'USA', 'Nordamerika', 25.762, -80.192, 330, 380],
  ['Honolulu', 'USA', 'Nordamerika', 21.307, -157.858, 400, 420],
  ['Vancouver', 'Canada', 'Nordamerika', 49.283, -123.121, 330, 380],
  ['Toronto', 'Canada', 'Nordamerika', 43.653, -79.383, 300, 360],
  // Mellemamerika & Caribien
  ['Mexico City', 'Mexico', 'Mellemamerika', 19.433, -99.133, 120, 220],
  ['Oaxaca', 'Mexico', 'Mellemamerika', 17.073, -96.726, 100, 200],
  ['Tulum', 'Mexico', 'Mellemamerika', 20.211, -87.465, 180, 300],
  ['Cancún', 'Mexico', 'Mellemamerika', 21.161, -86.851, 160, 280],
  ['Antigua', 'Guatemala', 'Mellemamerika', 14.557, -90.733, 100, 180],
  ['San José', 'Costa Rica', 'Mellemamerika', 9.928, -84.091, 150, 250],
  ['Panama City', 'Panama', 'Mellemamerika', 8.983, -79.517, 150, 250],
  ['Havana', 'Cuba', 'Mellemamerika', 23.113, -82.366, 150, 250],
  // Sydamerika
  ['Bogotá', 'Colombia', 'Sydamerika', 4.711, -74.072, 100, 180],
  ['Medellín', 'Colombia', 'Sydamerika', 6.244, -75.581, 100, 190],
  ['Cartagena', 'Colombia', 'Sydamerika', 10.391, -75.479, 130, 230],
  ['Quito', 'Ecuador', 'Sydamerika', -0.181, -78.468, 90, 170],
  ['Galápagos', 'Ecuador', 'Sydamerika', -0.743, -90.314, 300, 450],
  ['Lima', 'Peru', 'Sydamerika', -12.046, -77.043, 110, 200],
  ['Cusco', 'Peru', 'Sydamerika', -13.532, -71.968, 90, 180],
  ['La Paz', 'Bolivia', 'Sydamerika', -16.49, -68.119, 70, 150],
  ['Uyuni', 'Bolivia', 'Sydamerika', -20.46, -66.825, 90, 170],
  ['Santiago', 'Chile', 'Sydamerika', -33.449, -70.669, 150, 250],
  ['Buenos Aires', 'Argentina', 'Sydamerika', -34.604, -58.382, 120, 230],
  ['Mendoza', 'Argentina', 'Sydamerika', -32.889, -68.845, 120, 220],
  ['El Calafate', 'Argentina', 'Sydamerika', -50.338, -72.265, 180, 300],
  ['Rio de Janeiro', 'Brasilien', 'Sydamerika', -22.907, -43.173, 150, 250],
  ['São Paulo', 'Brasilien', 'Sydamerika', -23.551, -46.633, 150, 250],
  ['Florianópolis', 'Brasilien', 'Sydamerika', -27.595, -48.548, 140, 240],
  ['Montevideo', 'Uruguay', 'Sydamerika', -34.901, -56.165, 160, 260],
  // Afrika & Mellemøsten
  ['Cape Town', 'Sydafrika', 'Afrika', -33.925, 18.424, 150, 250],
  ['Johannesburg', 'Sydafrika', 'Afrika', -26.204, 28.047, 140, 240],
  ['Victoria Falls', 'Zimbabwe', 'Afrika', -17.932, 25.83, 150, 250],
  ['Nairobi', 'Kenya', 'Afrika', -1.292, 36.822, 120, 220],
  ['Zanzibar', 'Tanzania', 'Afrika', -6.165, 39.202, 120, 220],
  ['Marrakech', 'Marokko', 'Afrika', 31.629, -7.981, 90, 180],
  ['Kairo', 'Egypten', 'Afrika', 30.044, 31.236, 80, 160],
  ['Dubai', 'Forenede Arabiske Emirater', 'Mellemøsten', 25.205, 55.271, 250, 350],
  ['Istanbul', 'Tyrkiet', 'Mellemøsten', 41.008, 28.978, 120, 220],
  ['Amman', 'Jordan', 'Mellemøsten', 31.954, 35.911, 120, 220],
  // Europa
  ['København', 'Danmark', 'Europa', 55.676, 12.568, 250, 350],
  ['London', 'Storbritannien', 'Europa', 51.507, -0.128, 300, 400],
  ['Paris', 'Frankrig', 'Europa', 48.857, 2.352, 280, 380],
  ['Barcelona', 'Spanien', 'Europa', 41.385, 2.173, 220, 320],
  ['Lissabon', 'Portugal', 'Europa', 38.722, -9.139, 180, 280],
  ['Rom', 'Italien', 'Europa', 41.903, 12.496, 220, 320],
  ['Athen', 'Grækenland', 'Europa', 37.984, 23.728, 160, 260],
  ['Berlin', 'Tyskland', 'Europa', 52.52, 13.405, 200, 300],
  ['Prag', 'Tjekkiet', 'Europa', 50.075, 14.438, 150, 250],
  ['Budapest', 'Ungarn', 'Europa', 47.498, 19.04, 140, 240],
  ['Reykjavik', 'Island', 'Europa', 64.147, -21.942, 350, 450],
  // Tilføjet til planerne for 2027
  ['Siargao', 'Filippinerne', 'Asien', 9.848, 126.045, 120, 210],
  ['Kandy', 'Sri Lanka', 'Asien', 7.291, 80.636, 70, 150],
  ['Mirissa', 'Sri Lanka', 'Asien', 5.948, 80.457, 90, 170],
  ['La Fortuna', 'Costa Rica', 'Mellemamerika', 10.467, -84.643, 150, 250],
  ['Puerto Viejo', 'Costa Rica', 'Mellemamerika', 9.656, -82.754, 130, 230],
  ['Lake Atitlán', 'Guatemala', 'Mellemamerika', 14.74, -91.159, 90, 170],
  ['Caye Caulker', 'Belize', 'Mellemamerika', 17.742, -88.025, 170, 280],
  ['Tahiti (Papeete)', 'Fransk Polynesien', 'Oceanien', -17.535, -149.569, 450, 430],
  ['Moorea', 'Fransk Polynesien', 'Oceanien', -17.538, -149.83, 480, 430],
  ['Bora Bora', 'Fransk Polynesien', 'Oceanien', -16.5, -151.741, 650, 500],
];

export const CATALOG: CatalogPlace[] = rows.map(([name, country, region, lat, lng, bed, day]) => ({
  name,
  country,
  region,
  lat,
  lng,
  bed,
  day,
}));

export const REGIONS = [...new Set(CATALOG.map((p) => p.region))];

/** Fallback-priser pr. region når en by findes via fri søgning. */
export const REGION_DEFAULTS: Record<string, { bed: number; day: number }> = {
  Asien: { bed: 100, day: 190 },
  Oceanien: { bed: 250, day: 360 },
  Nordamerika: { bed: 350, day: 400 },
  Mellemamerika: { bed: 140, day: 240 },
  Sydamerika: { bed: 120, day: 210 },
  Afrika: { bed: 130, day: 220 },
  Mellemøsten: { bed: 180, day: 280 },
  Europa: { bed: 220, day: 320 },
  Andet: { bed: 200, day: 300 },
};

/** Gæt region ud fra koordinater (bruges ved fri søgning). */
export function guessRegion(lat: number, lng: number): string {
  if (lat > 35 && lng > -25 && lng < 45) return 'Europa';
  if (lat > 12 && lat < 42 && lng >= 34 && lng < 63) return 'Mellemøsten';
  if (lat <= 37 && lat > -36 && lng > -20 && lng < 52) return 'Afrika';
  if (lng >= 60 && lat > -11) return 'Asien';
  if ((lng >= 110 || lng < -150) && lat <= -11) return 'Oceanien';
  if (lng < -30 && lat < 12) return 'Sydamerika';
  if (lng < -30 && lat < 24) return 'Mellemamerika';
  if (lng < -30) return 'Nordamerika';
  return 'Andet';
}
