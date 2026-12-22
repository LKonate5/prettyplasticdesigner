import { describe, expect, it } from 'vitest';
import { cleanEvent, cleanUrl } from './counts';

describe('cleanUrl', () => {
  it('keeps the ad tags and drops click ids and the design in the hash', () => {
    expect(cleanUrl('https://design.prettyplastic.nl/?utm_source=ig&utm_content=a&fbclid=XYZ#d=secret')).toBe(
      'https://design.prettyplastic.nl/?utm_source=ig&utm_content=a',
    );
  });
});

describe('cleanEvent', () => {
  it('removes click ids everywhere and cleans every address', () => {
    const event = cleanEvent({
      properties: { fbclid: 'X', $session_entry_fbclid: 'X', $current_url: 'https://a.nl/?fbclid=X#h', utm_source: 'ig' },
      $set_once: { $initial_gclid: 'Y' },
    });
    expect(event).toEqual({ properties: { $current_url: 'https://a.nl/', utm_source: 'ig' }, $set_once: {} });
  });
  it('passes a dropped event through', () => expect(cleanEvent(null)).toBeNull());
});
