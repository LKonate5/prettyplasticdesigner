import { describe, expect, it } from 'vitest';
import { COUNTRIES } from './countries';
import {
  DEFAULT_DIAL_COUNTRY,
  DIAL_CODES,
  DIAL_COUNTRIES,
  DIAL_COUNTRIES_ORDERED,
  formatPhone,
  isPlausiblePhone,
  parsePhone,
} from './dialCodes';

describe('dial codes', () => {
  it('has a calling code for every country in the picker', () => {
    const missing = COUNTRIES.filter((c) => !DIAL_CODES[c.code]).map((c) => c.code);
    expect(missing).toEqual([]);
    expect(DIAL_COUNTRIES.length).toBe(COUNTRIES.length);
  });

  it('lists the main markets first without dropping anyone', () => {
    expect(DIAL_COUNTRIES_ORDERED.slice(0, 3).map((c) => c.code)).toEqual(['NL', 'BE', 'DE']);
    expect(DIAL_COUNTRIES_ORDERED.length).toBe(DIAL_COUNTRIES.length);
  });

  it('knows common calling codes', () => {
    expect(DIAL_CODES.NL).toBe('31');
    expect(DIAL_CODES.BE).toBe('32');
    expect(DIAL_CODES.DE).toBe('49');
    expect(DIAL_CODES.US).toBe('1');
    expect(DEFAULT_DIAL_COUNTRY).toBe('NL');
  });

  it('formats a phone number, dropping the national trunk zero', () => {
    expect(formatPhone('31', '06 12345678')).toBe('+31 6 12345678');
    expect(formatPhone('44', '7700 900123')).toBe('+44 7700 900123');
    expect(formatPhone('31', '  ')).toBe('');
  });

  it('parses a stored phone back into country and number', () => {
    expect(parsePhone('+31 6 12345678')).toEqual({ countryCode: 'NL', number: '6 12345678' });
    expect(parsePhone('+1 2025550123')).toEqual({ countryCode: 'US', number: '2025550123' });
    expect(parsePhone('+4915112345678')).toEqual({ countryCode: 'DE', number: '15112345678' });
    expect(parsePhone(undefined)).toEqual({ countryCode: 'NL', number: '' });
    expect(parsePhone('garbage')).toEqual({ countryCode: 'NL', number: '' });
  });

  it('validates phone numbers loosely', () => {
    expect(isPlausiblePhone('31', '6 12345678')).toBe(true);
    expect(isPlausiblePhone('31', '06-12345678')).toBe(true);
    expect(isPlausiblePhone('31', '12')).toBe(false);
    expect(isPlausiblePhone('31', 'abc')).toBe(false);
    expect(isPlausiblePhone('31', '1'.repeat(14))).toBe(false);
  });
});
