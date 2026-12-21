import { describe, expect, it } from 'vitest';
import { DEFAULT_LOOK, FINISHES, HARDWARE, NECKS, validateLook } from '../src/domain/bassLook';

describe('validateLook', () => {
  it('falls back to the default for missing or malformed data', () => {
    for (const input of [undefined, null, 'x', 5, [], {}])
      expect(validateLook(input)).toEqual(DEFAULT_LOOK);
  });
  it('keeps valid choices and drops unknown or inherited keys', () => {
    const legacyLook = { finish: 'sunburst', neck: 'maple', hardware: 'gold', leftHanded: true };
    expect(validateLook(legacyLook)).toEqual({
      headstock: 'inline',
      referenceColors: true,
      finish: 'sunburst',
      neck: 'maple',
      hardware: 'gold',
      leftHanded: true,
    });
    const bad = validateLook({ finish: 'toString', neck: '__proto__', hardware: 'constructor', leftHanded: 'yes' });
    expect(bad).toEqual(DEFAULT_LOOK);
  });
  it('restores the selected headstock and color mode', () => {
    expect(validateLook({ headstock: 'split', referenceColors: false })).toEqual({
      ...DEFAULT_LOOK,
      headstock: 'split',
      referenceColors: false,
    });
    expect(validateLook({ headstock: 'constructor', referenceColors: 'false' })).toEqual(DEFAULT_LOOK);
  });
  it('default look reproduces the original black / rosewood / chrome headstock', () => {
    expect(FINISHES[DEFAULT_LOOK.finish].stops[0]).toEqual([0, '#242629']);
    expect(NECKS[DEFAULT_LOOK.neck].stops[1]).toEqual([0.5, '#57504b']);
    expect(HARDWARE[DEFAULT_LOOK.hardware].metal[0]).toBe('#e4e8e9');
  });
});
