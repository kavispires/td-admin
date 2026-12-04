import { describe, expect, it } from 'vitest';
import { prepareTestimoniesForDownload } from './prepareTestimoniesForDownload';

describe('prepareTestimoniesForDownload', () => {
  it('merges legacy IDs before normalization, weights live votes, and retains server-only questions', () => {
    const local = { q1: { 'us-001': [4], 'us-1': [-1] } };
    const raw = {
      user: JSON.stringify({
        q1: JSON.stringify({ 'us-1': [1] }),
        q2: JSON.stringify({ 'us-2': [-1] }),
      }),
    };
    const original = structuredClone(local);
    expect(prepareTestimoniesForDownload(local, raw, [])).toEqual({
      q1: { 'us-001': '[4,-1,3]' },
      q2: { 'us-002': '[-3]' },
    });
    expect(local).toEqual(original);
  });

  it('filters only explicitly selected questions and rejects malformed source data', () => {
    const local = { q1: { 'us-001': [32] }, q2: { 'us-002': [-32] } };
    expect(prepareTestimoniesForDownload(local, {}, ['q1', 'missing'])).toEqual({
      q2: { 'us-002': '[-32]' },
    });
    expect(() => prepareTestimoniesForDownload(local, { user: 'invalid' }, [])).toThrow();
  });
});
