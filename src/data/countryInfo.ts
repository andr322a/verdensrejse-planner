/**
 * Landenavne på dansk ↔ navnet i world-atlas (globussens kort) ↔ ISO-kode (til flag).
 * [dansk navn, world-atlas-navn ('' hvis landet er for lille til kortet), ISO 3166-1 alpha-2]
 */
type Row = [da: string, atlas: string, iso: string];

const ROWS: Row[] = [
  // Europa
  ['Danmark', 'Denmark', 'DK'], ['Norge', 'Norway', 'NO'], ['Sverige', 'Sweden', 'SE'], ['Finland', 'Finland', 'FI'],
  ['Island', 'Iceland', 'IS'], ['Færøerne', '', 'FO'], ['Grønland', 'Greenland', 'GL'], ['Storbritannien', 'United Kingdom', 'GB'],
  ['Irland', 'Ireland', 'IE'], ['Frankrig', 'France', 'FR'], ['Belgien', 'Belgium', 'BE'], ['Nederlandene', 'Netherlands', 'NL'],
  ['Luxembourg', 'Luxembourg', 'LU'], ['Tyskland', 'Germany', 'DE'], ['Schweiz', 'Switzerland', 'CH'], ['Østrig', 'Austria', 'AT'],
  ['Spanien', 'Spain', 'ES'], ['Portugal', 'Portugal', 'PT'], ['Italien', 'Italy', 'IT'], ['Malta', '', 'MT'],
  ['Slovenien', 'Slovenia', 'SI'], ['Kroatien', 'Croatia', 'HR'], ['Bosnien-Hercegovina', 'Bosnia and Herz.', 'BA'], ['Serbien', 'Serbia', 'RS'],
  ['Montenegro', 'Montenegro', 'ME'], ['Albanien', 'Albania', 'AL'], ['Nordmakedonien', 'Macedonia', 'MK'], ['Kosovo', 'Kosovo', 'XK'],
  ['Grækenland', 'Greece', 'GR'], ['Bulgarien', 'Bulgaria', 'BG'], ['Rumænien', 'Romania', 'RO'], ['Ungarn', 'Hungary', 'HU'],
  ['Slovakiet', 'Slovakia', 'SK'], ['Tjekkiet', 'Czechia', 'CZ'], ['Polen', 'Poland', 'PL'], ['Litauen', 'Lithuania', 'LT'],
  ['Letland', 'Latvia', 'LV'], ['Estland', 'Estonia', 'EE'], ['Hviderusland', 'Belarus', 'BY'], ['Ukraine', 'Ukraine', 'UA'],
  ['Moldova', 'Moldova', 'MD'], ['Rusland', 'Russia', 'RU'], ['Cypern', 'Cyprus', 'CY'], ['Nordcypern', 'N. Cyprus', 'CY'],
  // Mellemøsten og Kaukasus
  ['Tyrkiet', 'Turkey', 'TR'], ['Georgien', 'Georgia', 'GE'], ['Armenien', 'Armenia', 'AM'], ['Aserbajdsjan', 'Azerbaijan', 'AZ'],
  ['Libanon', 'Lebanon', 'LB'], ['Syrien', 'Syria', 'SY'], ['Jordan', 'Jordan', 'JO'], ['Israel', 'Israel', 'IL'],
  ['Palæstina', 'Palestine', 'PS'], ['Irak', 'Iraq', 'IQ'], ['Iran', 'Iran', 'IR'], ['Kuwait', 'Kuwait', 'KW'],
  ['Saudi-Arabien', 'Saudi Arabia', 'SA'], ['Bahrain', '', 'BH'], ['Qatar', 'Qatar', 'QA'], ['Forenede Arabiske Emirater', 'United Arab Emirates', 'AE'],
  ['Oman', 'Oman', 'OM'], ['Yemen', 'Yemen', 'YE'],
  // Asien
  ['Afghanistan', 'Afghanistan', 'AF'], ['Pakistan', 'Pakistan', 'PK'], ['Indien', 'India', 'IN'], ['Nepal', 'Nepal', 'NP'],
  ['Bhutan', 'Bhutan', 'BT'], ['Bangladesh', 'Bangladesh', 'BD'], ['Sri Lanka', 'Sri Lanka', 'LK'], ['Maldiverne', '', 'MV'],
  ['Usbekistan', 'Uzbekistan', 'UZ'], ['Kasakhstan', 'Kazakhstan', 'KZ'], ['Kirgisistan', 'Kyrgyzstan', 'KG'], ['Tadsjikistan', 'Tajikistan', 'TJ'],
  ['Turkmenistan', 'Turkmenistan', 'TM'], ['Mongoliet', 'Mongolia', 'MN'], ['Kina', 'China', 'CN'], ['Taiwan', 'Taiwan', 'TW'],
  ['Sydkorea', 'South Korea', 'KR'], ['Nordkorea', 'North Korea', 'KP'], ['Japan', 'Japan', 'JP'], ['Myanmar', 'Myanmar', 'MM'],
  ['Thailand', 'Thailand', 'TH'], ['Laos', 'Laos', 'LA'], ['Cambodja', 'Cambodia', 'KH'], ['Vietnam', 'Vietnam', 'VN'],
  ['Malaysia', 'Malaysia', 'MY'], ['Singapore', '', 'SG'], ['Brunei', 'Brunei', 'BN'], ['Indonesien', 'Indonesia', 'ID'],
  ['Østtimor', 'Timor-Leste', 'TL'], ['Filippinerne', 'Philippines', 'PH'],
  // Oceanien
  ['Australien', 'Australia', 'AU'], ['New Zealand', 'New Zealand', 'NZ'], ['Papua Ny Guinea', 'Papua New Guinea', 'PG'],
  ['Salomonøerne', 'Solomon Is.', 'SB'], ['Vanuatu', 'Vanuatu', 'VU'], ['Ny Kaledonien', 'New Caledonia', 'NC'], ['Fiji', 'Fiji', 'FJ'],
  ['Samoa', '', 'WS'], ['Tonga', '', 'TO'], ['Fransk Polynesien', '', 'PF'], ['Kiribati', '', 'KI'], ['Marshalløerne', '', 'MH'],
  ['Mikronesien', '', 'FM'], ['Palau', '', 'PW'],
  // Afrika
  ['Egypten', 'Egypt', 'EG'], ['Libyen', 'Libya', 'LY'], ['Tunesien', 'Tunisia', 'TN'], ['Algeriet', 'Algeria', 'DZ'],
  ['Marokko', 'Morocco', 'MA'], ['Vestsahara', 'W. Sahara', 'EH'], ['Mauretanien', 'Mauritania', 'MR'], ['Senegal', 'Senegal', 'SN'],
  ['Gambia', 'Gambia', 'GM'], ['Guinea-Bissau', 'Guinea-Bissau', 'GW'], ['Guinea', 'Guinea', 'GN'], ['Sierra Leone', 'Sierra Leone', 'SL'],
  ['Liberia', 'Liberia', 'LR'], ['Elfenbenskysten', "Côte d'Ivoire", 'CI'], ['Ghana', 'Ghana', 'GH'], ['Togo', 'Togo', 'TG'],
  ['Benin', 'Benin', 'BJ'], ['Nigeria', 'Nigeria', 'NG'], ['Mali', 'Mali', 'ML'], ['Burkina Faso', 'Burkina Faso', 'BF'],
  ['Niger', 'Niger', 'NE'], ['Tchad', 'Chad', 'TD'], ['Sudan', 'Sudan', 'SD'], ['Sydsudan', 'S. Sudan', 'SS'],
  ['Eritrea', 'Eritrea', 'ER'], ['Etiopien', 'Ethiopia', 'ET'], ['Djibouti', 'Djibouti', 'DJ'], ['Somalia', 'Somalia', 'SO'],
  ['Somaliland', 'Somaliland', 'SO'], ['Kenya', 'Kenya', 'KE'], ['Uganda', 'Uganda', 'UG'], ['Rwanda', 'Rwanda', 'RW'],
  ['Burundi', 'Burundi', 'BI'], ['Tanzania', 'Tanzania', 'TZ'], ['Cameroun', 'Cameroon', 'CM'], ['Ækvatorialguinea', 'Eq. Guinea', 'GQ'],
  ['Gabon', 'Gabon', 'GA'], ['Republikken Congo', 'Congo', 'CG'], ['DR Congo', 'Dem. Rep. Congo', 'CD'],
  ['Den Centralafrikanske Republik', 'Central African Rep.', 'CF'], ['Angola', 'Angola', 'AO'], ['Zambia', 'Zambia', 'ZM'],
  ['Malawi', 'Malawi', 'MW'], ['Mozambique', 'Mozambique', 'MZ'], ['Zimbabwe', 'Zimbabwe', 'ZW'], ['Botswana', 'Botswana', 'BW'],
  ['Namibia', 'Namibia', 'NA'], ['Sydafrika', 'South Africa', 'ZA'], ['Lesotho', 'Lesotho', 'LS'], ['Eswatini', 'eSwatini', 'SZ'],
  ['Madagaskar', 'Madagascar', 'MG'], ['Mauritius', '', 'MU'], ['Seychellerne', '', 'SC'], ['Comorerne', '', 'KM'],
  ['Kap Verde', '', 'CV'], ['São Tomé og Príncipe', '', 'ST'],
  // Nordamerika
  ['USA', 'United States of America', 'US'], ['Canada', 'Canada', 'CA'], ['Mexico', 'Mexico', 'MX'],
  // Mellemamerika og Caribien
  ['Guatemala', 'Guatemala', 'GT'], ['Belize', 'Belize', 'BZ'], ['El Salvador', 'El Salvador', 'SV'], ['Honduras', 'Honduras', 'HN'],
  ['Nicaragua', 'Nicaragua', 'NI'], ['Costa Rica', 'Costa Rica', 'CR'], ['Panama', 'Panama', 'PA'], ['Cuba', 'Cuba', 'CU'],
  ['Jamaica', 'Jamaica', 'JM'], ['Haiti', 'Haiti', 'HT'], ['Den Dominikanske Republik', 'Dominican Rep.', 'DO'], ['Puerto Rico', 'Puerto Rico', 'PR'],
  ['Bahamas', 'Bahamas', 'BS'], ['Barbados', '', 'BB'], ['Trinidad og Tobago', 'Trinidad and Tobago', 'TT'],
  // Sydamerika
  ['Colombia', 'Colombia', 'CO'], ['Venezuela', 'Venezuela', 'VE'], ['Guyana', 'Guyana', 'GY'], ['Surinam', 'Suriname', 'SR'],
  ['Fransk Guyana', '', 'GF'], ['Ecuador', 'Ecuador', 'EC'], ['Peru', 'Peru', 'PE'], ['Bolivia', 'Bolivia', 'BO'],
  ['Brasilien', 'Brazil', 'BR'], ['Paraguay', 'Paraguay', 'PY'], ['Chile', 'Chile', 'CL'], ['Argentina', 'Argentina', 'AR'],
  ['Uruguay', 'Uruguay', 'UY'], ['Falklandsøerne', 'Falkland Is.', 'FK'],
];

/** Andre danske stavemåder (bl.a. fra OpenStreetMap-søgning) */
const ALIASES: Record<string, string> = {
  Holland: 'Nederlandene',
  'Amerikas Forenede Stater': 'USA',
  'Det Forenede Kongerige': 'Storbritannien',
  England: 'Storbritannien',
  'Den Demokratiske Republik Congo': 'DR Congo',
  Makedonien: 'Nordmakedonien',
  'Timor-Leste': 'Østtimor',
  'Republikken Korea': 'Sydkorea',
  Tjekiet: 'Tjekkiet',
};

const byDa = new Map(ROWS.map((r) => [r[0], r]));
const byAtlas = new Map(ROWS.filter((r) => r[1]).map((r) => [r[1], r]));

/** Flag-emoji for et dansk landenavn, fx "Thailand" → 🇹🇭. Tom streng hvis landet er ukendt. */
export function flag(country: string): string {
  const row = byDa.get(ALIASES[country] ?? country);
  if (!row) return '';
  return String.fromCodePoint(...[...row[2]].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/** Dansk navn for et land på globussens kort (world-atlas bruger engelske navne). */
export function danishName(atlasName: string): string {
  return byAtlas.get(atlasName)?.[0] ?? atlasName;
}
