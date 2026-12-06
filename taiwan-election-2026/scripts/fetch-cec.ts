// Fetches the 22 official CEC mayor/magistrate pages, converts them to an
// ElectionSnapshot and writes it to the given path.
//   node --experimental-strip-types scripts/fetch-cec.ts <out.json>
// Exit codes: 0 = written (or unchanged), 2 = nothing usable fetched (file left untouched).
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { parseDistrictHtml } from '../src/data/adapter.ts';
import { CEC_INDEX, CEC_INDEX_TITLE, DISTRICTS, ELECTION_ID, ELECTION_NAME, ELECTION_YEAR, districtUrl } from '../src/data/districts.ts';
import { dataFingerprint, validateSnapshot } from '../src/data/snapshot.ts';
import type { District, ElectionSnapshot } from '../src/types.ts';

const UA = 'taiwan-election-2026-unofficial-viewer (GitHub Actions; +https://github.com/ssttbeachboy/game)';
const HEARTBEAT_MS = 10 * 60_000; // rewrite at least this often so "最近成功取得" stays honest

async function get(url: string): Promise<string> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 15_000);
  try {
    const res = await fetch(url, { headers: { 'User-Agent': UA }, signal: ctrl.signal });
    if (!res.ok) throw Object.assign(new Error(`HTTP ${res.status}`), { status: res.status });
    return await res.text();
  } finally {
    clearTimeout(t);
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const out = process.argv[2];
  if (!out) throw new Error('usage: fetch-cec.ts <out.json>');

  let prev: ElectionSnapshot | null = null;
  try {
    prev = validateSnapshot(JSON.parse(readFileSync(out, 'utf8')), ELECTION_ID);
  } catch {
    prev = null;
  }

  // Confirm the official site is still serving this election (guards against a wrong year / election).
  const index = await get(CEC_INDEX);
  if (!index.includes(CEC_INDEX_TITLE)) throw new Error(`官方頁面標題不是「${CEC_INDEX_TITLE}」，停止更新`);

  const districts: District[] = [];
  let okCount = 0;
  let stop = false;
  for (const def of DISTRICTS) {
    const url = districtUrl(def.id);
    const old = prev?.districts.find((d) => d.id === def.id) ?? null;
    let msg = '';
    if (!stop) {
      try {
        const html = await get(url);
        const d = parseDistrictHtml(html, def, ELECTION_YEAR, url);
        if (old) {
          for (const c of d.candidates) {
            const o = old.candidates.find((x) => x.number === c.number);
            if (o?.votes != null && c.votes != null && c.votes < o.votes) {
              console.log(`::notice::${def.name} ${c.name} 票數修正 ${o.votes} → ${c.votes}（保留官方修正）`);
            }
          }
        }
        districts.push(d);
        okCount++;
        await sleep(250);
        continue;
      } catch (e) {
        const err = e as Error & { status?: number };
        msg = err.message;
        if (err.status === 429 || (err.status ?? 0) >= 500) stop = true; // back off for this run
        console.log(`::warning::${def.name}: ${msg}`);
      }
    } else msg = '本輪暫停擷取（來源限流或錯誤）';
    districts.push(
      old
        ? { ...old, fetchError: msg }
        : { id: def.id, name: def.name, kind: def.kind, sourceUrl: url, sourceUpdatedAt: null, countedStations: null, totalStations: null, candidates: [], fetchError: msg },
    );
  }

  if (okCount === 0) {
    console.log('::error::沒有任何縣市擷取成功，不覆蓋既有資料');
    process.exit(2);
  }

  const times = districts.map((d) => d.sourceUpdatedAt).filter((t): t is string => !!t).sort();
  const snap: ElectionSnapshot = {
    electionId: ELECTION_ID,
    electionName: ELECTION_NAME,
    sourceUrl: CEC_INDEX,
    sourceUpdatedAt: times.at(-1) ?? null,
    fetchedAt: new Date().toISOString(),
    // districts with no candidates (never fetched) fail validation, so drop them
    districts: districts.filter((d) => d.candidates.length > 0),
  };
  validateSnapshot(snap, ELECTION_ID);

  const changed = !prev || dataFingerprint(prev) !== dataFingerprint(snap);
  const stale = !prev || Date.now() - Date.parse(prev.fetchedAt) > HEARTBEAT_MS;
  console.log(`ok=${okCount}/${DISTRICTS.length} changed=${changed} heartbeat=${stale} source=${snap.sourceUpdatedAt}`);
  if (changed || stale) {
    mkdirSync(dirname(out), { recursive: true });
    writeFileSync(out, JSON.stringify(snap, null, 1) + '\n');
  }
}

main().catch((e) => {
  console.log(`::error::${(e as Error).message}`);
  process.exit(2);
});
