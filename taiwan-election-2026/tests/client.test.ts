import { describe, expect, it } from 'vitest';
import { SnapshotClient } from '../src/data/client.ts';
import type { ElectionSnapshot } from '../src/types.ts';

const ID = '2026-local-mayor';
const snap = (fetchedAt: string, votes = 10, electionId = ID): ElectionSnapshot => ({
  electionId, electionName: '', sourceUrl: '', sourceUpdatedAt: '2026-11-28T18:00:00+08:00', fetchedAt,
  districts: [{ id: '63000', name: '臺北市', kind: 'CM', sourceUrl: '', sourceUpdatedAt: null, countedStations: 1, totalStations: 2,
    candidates: [{ id: 'a', number: 1, name: 'A', party: 'P', votes, officiallyElected: null }] }],
});
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });

function clientWith(...responses: (() => Promise<Response>)[]) {
  let i = 0;
  return new SnapshotClient('/d.json', ID, (() => responses[i++]()) as typeof fetch, 50);
}

describe('SnapshotClient', () => {
  it('keeps the last good snapshot on 500 / 429 / timeout / invalid data', async () => {
    const good = snap('2026-11-28T10:00:00Z');
    const c = clientWith(
      async () => json(good),
      async () => json({}, 500),
      async () => json({}, 429),
      () => new Promise((_, rej) => setTimeout(() => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })), 10)),
      async () => json(snap('2026-11-28T11:00:00Z', -5)),
      async () => json(snap('2026-11-28T11:00:00Z', 5, '2022-local-mayor')),
      async () => new Response('<html>', { status: 200 }),
    );
    expect((await c.refresh()).ok).toBe(true);
    const kinds = [];
    for (let i = 0; i < 6; i++) {
      const r = await c.refresh();
      kinds.push(r.ok ? 'ok' : r.kind);
      expect(c.last).toEqual(good);
    }
    expect(kinds).toEqual(['http', 'http', 'timeout', 'invalid', 'invalid', 'invalid']);
  });
  it('reports 404 as notfound (data not yet published)', async () => {
    const c = clientWith(async () => json({}, 404));
    const r = await c.refresh();
    expect(r.ok ? '' : r.kind).toBe('notfound');
    expect(c.last).toBeNull();
  });
  it('accepts official corrections that lower vote counts', async () => {
    const c = clientWith(async () => json(snap('2026-11-28T10:00:00Z', 100)), async () => json(snap('2026-11-28T10:05:00Z', 90)));
    await c.refresh();
    await c.refresh();
    expect(c.last!.districts[0].candidates[0].votes).toBe(90);
  });
  it('ignores an out-of-order older snapshot', async () => {
    const c = clientWith(async () => json(snap('2026-11-28T10:05:00Z', 100)), async () => json(snap('2026-11-28T10:00:00Z', 50)));
    await c.refresh();
    await c.refresh();
    expect(c.last!.districts[0].candidates[0].votes).toBe(100);
  });
  it('never overlaps requests', async () => {
    let calls = 0;
    let release!: () => void;
    const c = new SnapshotClient('/d.json', ID, (() => { calls++; return new Promise<Response>((r) => { release = () => r(json(snap('2026-11-28T10:00:00Z'))); }); }) as typeof fetch, 1000);
    const p1 = c.refresh();
    const r2 = await c.refresh();
    expect(r2.ok ? '' : r2.kind).toBe('busy');
    release();
    await p1;
    expect(calls).toBe(1);
  });
});
