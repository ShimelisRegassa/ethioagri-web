import { describe, expect, it } from 'vitest';
import { am } from './am';
import { en } from './en';
import { om } from './om';

function flattenKeys(obj: Record<string, unknown>, prefix = ''): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (typeof v === 'string') {
      out[key] = v;
    } else if (v && typeof v === 'object') {
      Object.assign(out, flattenKeys(v as Record<string, unknown>, key));
    }
  }
  return out;
}

function extractPlaceholders(str: string): string[] {
  return [...str.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
}

describe('Trilingual dictionary completeness (EN / OM / AM)', () => {
  const enFlat = flattenKeys(en as unknown as Record<string, unknown>);
  const omFlat = flattenKeys(om as unknown as Record<string, unknown>);
  const amFlat = flattenKeys(am as unknown as Record<string, unknown>);

  it('has identical key sets across English, Afaan Oromoo, and Amharic', () => {
    expect(Object.keys(omFlat).sort()).toEqual(Object.keys(enFlat).sort());
    expect(Object.keys(amFlat).sort()).toEqual(Object.keys(enFlat).sort());
  });

  it('has no empty values and preserves all template placeholders across languages', () => {
    for (const [key, enVal] of Object.entries(enFlat)) {
      const omVal = omFlat[key];
      const amVal = amFlat[key];
      expect(enVal.trim().length, `Empty EN key: ${key}`).toBeGreaterThan(0);
      expect(omVal.trim().length, `Empty OM key: ${key}`).toBeGreaterThan(0);
      expect(amVal.trim().length, `Empty AM key: ${key}`).toBeGreaterThan(0);

      expect(extractPlaceholders(omVal), `Placeholder mismatch in OM key: ${key}`).toEqual(
        extractPlaceholders(enVal),
      );
      expect(extractPlaceholders(amVal), `Placeholder mismatch in AM key: ${key}`).toEqual(
        extractPlaceholders(enVal),
      );
    }
  });
});
