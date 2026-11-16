import { COUNTRIES } from './countries';

/** International calling codes (digits only, no "+") per ISO 3166-1 alpha-2 country code. */
export const DIAL_CODES: Readonly<Record<string, string>> = {
  AD: '376', AE: '971', AF: '93', AG: '1268', AI: '1264', AL: '355', AM: '374', AO: '244',
  AQ: '672', AR: '54', AS: '1684', AT: '43', AU: '61', AW: '297', AX: '358', AZ: '994',
  BA: '387', BB: '1246', BD: '880', BE: '32', BF: '226', BG: '359', BH: '973', BI: '257',
  BJ: '229', BL: '590', BM: '1441', BN: '673', BO: '591', BQ: '599', BR: '55', BS: '1242',
  BT: '975', BV: '47', BW: '267', BY: '375', BZ: '501', CA: '1', CC: '61', CD: '243',
  CF: '236', CG: '242', CH: '41', CI: '225', CK: '682', CL: '56', CM: '237', CN: '86',
  CO: '57', CR: '506', CU: '53', CV: '238', CW: '599', CX: '61', CY: '357', CZ: '420',
  DE: '49', DJ: '253', DK: '45', DM: '1767', DO: '1809', DZ: '213', EC: '593', EE: '372',
  EG: '20', EH: '212', ER: '291', ES: '34', ET: '251', FI: '358', FJ: '679', FK: '500',
  FM: '691', FO: '298', FR: '33', GA: '241', GB: '44', GD: '1473', GE: '995', GF: '594',
  GG: '44', GH: '233', GI: '350', GL: '299', GM: '220', GN: '224', GP: '590', GQ: '240',
  GR: '30', GS: '500', GT: '502', GU: '1671', GW: '245', GY: '592', HK: '852', HM: '672',
  HN: '504', HR: '385', HT: '509', HU: '36', ID: '62', IE: '353', IL: '972', IM: '44',
  IN: '91', IO: '246', IQ: '964', IR: '98', IS: '354', IT: '39', JE: '44', JM: '1876',
  JO: '962', JP: '81', KE: '254', KG: '996', KH: '855', KI: '686', KM: '269', KN: '1869',
  KP: '850', KR: '82', KW: '965', KY: '1345', KZ: '7', LA: '856', LB: '961', LC: '1758',
  LI: '423', LK: '94', LR: '231', LS: '266', LT: '370', LU: '352', LV: '371', LY: '218',
  MA: '212', MC: '377', MD: '373', ME: '382', MF: '590', MG: '261', MH: '692', MK: '389',
  ML: '223', MM: '95', MN: '976', MO: '853', MP: '1670', MQ: '596', MR: '222', MS: '1664',
  MT: '356', MU: '230', MV: '960', MW: '265', MX: '52', MY: '60', MZ: '258', NA: '264',
  NC: '687', NE: '227', NF: '672', NG: '234', NI: '505', NL: '31', NO: '47', NP: '977',
  NR: '674', NU: '683', NZ: '64', OM: '968', PA: '507', PE: '51', PF: '689', PG: '675',
  PH: '63', PK: '92', PL: '48', PM: '508', PN: '64', PR: '1787', PS: '970', PT: '351',
  PW: '680', PY: '595', QA: '974', RE: '262', RO: '40', RS: '381', RU: '7', RW: '250',
  SA: '966', SB: '677', SC: '248', SD: '249', SE: '46', SG: '65', SH: '290', SI: '386',
  SJ: '47', SK: '421', SL: '232', SM: '378', SN: '221', SO: '252', SR: '597', SS: '211',
  ST: '239', SV: '503', SX: '1721', SY: '963', SZ: '268', TC: '1649', TD: '235', TF: '262',
  TG: '228', TH: '66', TJ: '992', TK: '690', TL: '670', TM: '993', TN: '216', TO: '676',
  TR: '90', TT: '1868', TV: '688', TW: '886', TZ: '255', UA: '380', UG: '256', UM: '1',
  US: '1', UY: '598', UZ: '998', VA: '39', VC: '1784', VE: '58', VG: '1284', VI: '1340',
  VN: '84', VU: '678', WF: '681', WS: '685', XK: '383', YE: '967', YT: '262', ZA: '27',
  ZM: '260', ZW: '263',
};

export interface DialCountry {
  /** ISO country code. */
  code: string;
  name: string;
  flag: string;
  /** Digits only, e.g. "31". */
  dial: string;
}

/** Countries with a calling code, for the phone picker (same names/flags as COUNTRIES). */
export const DIAL_COUNTRIES: readonly DialCountry[] = COUNTRIES.flatMap((country) => {
  const dial = DIAL_CODES[country.code];
  return dial ? [{ code: country.code, name: country.name, flag: country.flag, dial }] : [];
});

export const DEFAULT_DIAL_COUNTRY = 'NL';

/** Shown first in the picker (Pretty Plastic's main markets), the rest follow alphabetically. */
const PINNED_DIAL_COUNTRIES = ['NL', 'BE', 'DE', 'FR', 'GB', 'US'];

/** Picker order: pinned countries first, then everything else A to Z. */
export const DIAL_COUNTRIES_ORDERED: readonly DialCountry[] = [
  ...PINNED_DIAL_COUNTRIES.flatMap((code) => DIAL_COUNTRIES.filter((c) => c.code === code)),
  ...DIAL_COUNTRIES.filter((c) => !PINNED_DIAL_COUNTRIES.includes(c.code)),
];

/** "+31" */
export const dialLabel = (dial: string): string => `+${dial}`;

/** Joins calling code and number: "+31 6 12345678". Empty when no number was typed. */
export function formatPhone(dial: string, number: string): string {
  const local = number.trim().replace(/^0+(?=\d)/, '');
  return local ? `+${dial} ${local}` : '';
}

/**
 * Splits a stored "+31 6 12345678" back into a calling code and number. Longest matching
 * calling code wins; unknown prefixes fall back to the default country.
 */
export function parsePhone(
  value: string | undefined,
): { countryCode: string; number: string } {
  const fallback = { countryCode: DEFAULT_DIAL_COUNTRY, number: '' };
  const match = value?.trim().match(/^\+(\d+)\s*(.*)$/);
  if (!match) return fallback;
  const digits = match[1];
  for (let len = Math.min(4, digits.length); len >= 1; len--) {
    const dial = digits.slice(0, len);
    const country = pickCountryForDial(dial);
    if (country) {
      return { countryCode: country, number: `${digits.slice(len)}${match[2] ? ` ${match[2]}` : ''}`.trim() };
    }
  }
  return fallback;
}

/** Of several countries sharing a code (e.g. +1), prefer the best-known one. */
const SHARED_DIAL_PREFERENCE = ['US', 'GB', 'RU', 'FR', 'AU', 'NL', 'IT', 'NO', 'FI', 'MA', 'CN', 'NZ'];

function pickCountryForDial(dial: string): string | null {
  const matches = DIAL_COUNTRIES.filter((c) => c.dial === dial).map((c) => c.code);
  if (matches.length === 0) return null;
  return SHARED_DIAL_PREFERENCE.find((code) => matches.includes(code)) ?? matches[0];
}

/** Light sanity check: 6 to 15 digits (E.164 maximum, including the calling code). */
export function isPlausiblePhone(dial: string, number: string): boolean {
  if (!/^[\d\s().\-/]+$/.test(number.trim())) return false;
  const digits = number.replace(/\D/g, '').replace(/^0+/, '');
  return digits.length >= 4 && dial.length + digits.length <= 15;
}
