import { describe, expect, it } from 'vitest';
import { designPayload, designTileEvents } from './analytics';

const schedule = {
  rows: [
    { material: { colour: 'green', shade: 'dark' }, count: 120 },
    { material: { colour: 'grey', shade: 'light' }, count: 0 },
    { material: { colour: 'ochre', shade: 'medium' }, count: 30 },
  ],
};

describe('designTileEvents', () => {
  it('sends one entry per colour+tint that is used, with tiles for the whole project', () => {
    expect(designTileEvents('first-one', schedule, 2, 'export')).toEqual([
      { product_id: 'first-one', colour: 'green', shade: 'dark', tiles: 240, design_action: 'export' },
      { product_id: 'first-one', colour: 'ochre', shade: 'medium', tiles: 60, design_action: 'export' },
    ]);
  });
  it('treats a missing repeat as one', () => {
    expect(designTileEvents('first-one', schedule, NaN, 'quote_request')[0].tiles).toBe(120);
  });
});

describe('designPayload', () => {
  it('sends the dashboard one message per design with its tiles per colour+tint', () => {
    expect(designPayload('basic-third', schedule, 3, 'sample_request')).toEqual({
      kind: 'design',
      action: 'sample_request',
      product: 'basic-third',
      tiles: [
        { colour: 'green', shade: 'dark', tiles: 360 },
        { colour: 'ochre', shade: 'medium', tiles: 90 },
      ],
    });
  });
  it('sends nothing for an empty design', () => {
    expect(designPayload('first-one', { rows: [] }, 1, 'export')).toBeNull();
  });
});
