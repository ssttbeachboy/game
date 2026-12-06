import { describe, expect, it } from 'vitest';
import { districtMetrics, share, summarize, partyColor, fmtPct, fmtTaipei } from '../src/data/metrics.ts';
import type { District, ElectionSnapshot } from '../src/types.ts';

const mk = (votes: (number | null)[], st: [number | null, number | null] = [10, 100], id = 'x'): District => ({
  id, name: id, kind: 'CO', sourceUrl: '', sourceUpdatedAt: null, countedStations: st[0], totalStations: st[1],
  candidates: votes.map((v, i) => ({ id: `${id}-${i + 1}`, number: i + 1, name: `C${i + 1}`, party: i === 0 ? '甲黨' : '乙黨', votes: v, officiallyElected: null })),
});

describe('districtMetrics', () => {
  it('leader, margin and share', () => {
    const m = districtMetrics(mk([300, 700]));
    expect(m.status).toBe('leading');
    expect(m.leader!.number).toBe(2);
    expect(m.margin).toBe(400);
    expect(m.marginPct).toBeCloseTo(0.4);
    expect(share(mk([300, 700]).candidates[0], 1000)).toBeCloseTo(0.3);
    expect(m.progress).toBeCloseTo(0.1);
  });
  it('zero votes → novotes, share is —', () => {
    const d = mk([0, 0]);
    expect(districtMetrics(d).status).toBe('novotes');
    expect(share(d.candidates[0], 0)).toBeNull();
    expect(fmtPct(null)).toBe('—');
  });
  it('tie is separate from leading', () => {
    expect(districtMetrics(mk([500, 500, 10])).status).toBe('tie');
  });
  it('missing votes is not zero', () => {
    const m = districtMetrics(mk([500, null]));
    expect(m.status).toBe('missing');
    expect(m.total).toBeNull();
  });
  it('progress is null without official station counts', () => {
    expect(districtMetrics(mk([1, 2], [null, null])).progress).toBeNull();
    expect(districtMetrics(mk([1, 2], [0, 0])).progress).toBeNull();
  });
  it('elected only from the official flag', () => {
    const d = mk([900, 100], [100, 100]);
    expect(districtMetrics(d).elected).toEqual([]);
    d.candidates[0].officiallyElected = true;
    expect(districtMetrics(d).elected.map((c) => c.number)).toEqual([1]);
  });
});

describe('summarize', () => {
  it('counts leading by party plus tie / novotes / missing', () => {
    const snap: ElectionSnapshot = {
      electionId: 'e', electionName: '', sourceUrl: '', sourceUpdatedAt: null, fetchedAt: new Date().toISOString(),
      districts: [mk([9, 1], undefined, 'a'), mk([8, 2], undefined, 'b'), mk([1, 9], undefined, 'c'), mk([5, 5], undefined, 'd'), mk([0, 0], undefined, 'e'), mk([null, 3], undefined, 'f')],
    };
    const s = summarize(snap);
    expect(s.leadingByParty).toEqual([{ party: '甲黨', count: 2 }, { party: '乙黨', count: 1 }]);
    expect([s.tie, s.novotes, s.missing]).toEqual([1, 1, 1]);
  });
});

describe('format', () => {
  it('party colours are stable', () => {
    expect(partyColor('某某黨')).toBe(partyColor('某某黨'));
    expect(partyColor('民主進步黨')).toBe('#1b9431');
  });
  it('formats time in Asia/Taipei', () => {
    expect(fmtTaipei('2026-11-28T08:30:00Z')).toContain('16:30');
  });
});
