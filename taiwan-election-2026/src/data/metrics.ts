import type { Candidate, District, ElectionSnapshot } from '../types.ts';

export type LeadStatus = 'leading' | 'tie' | 'novotes' | 'missing';

export interface DistrictMetrics {
  total: number | null; // sum of candidate votes; null if any candidate's votes missing
  status: LeadStatus;
  leader: Candidate | null; // only when status === 'leading'
  margin: number | null; // first - second votes
  marginPct: number | null; // margin / total
  progress: number | null; // counted / total stations
  elected: Candidate[]; // officially marked only
}

export function voteTotal(d: District): number | null {
  let sum = 0;
  for (const c of d.candidates) {
    if (c.votes === null) return null;
    sum += c.votes;
  }
  return d.candidates.length ? sum : null;
}

/** Vote share 0..1, or null when the denominator is 0 or data is incomplete. */
export function share(c: Candidate, total: number | null): number | null {
  if (total === null || total === 0 || c.votes === null) return null;
  return c.votes / total;
}

export function progress(d: District): number | null {
  if (d.countedStations === null || d.totalStations === null || d.totalStations === 0) return null;
  return d.countedStations / d.totalStations;
}

export function byVotes(a: Candidate, b: Candidate): number {
  return (b.votes ?? -1) - (a.votes ?? -1) || a.number - b.number;
}

export function districtMetrics(d: District): DistrictMetrics {
  const total = voteTotal(d);
  const elected = d.candidates.filter((c) => c.officiallyElected === true);
  const base = { total, progress: progress(d), elected };
  if (total === null) return { ...base, status: 'missing', leader: null, margin: null, marginPct: null };
  if (total === 0) return { ...base, status: 'novotes', leader: null, margin: null, marginPct: null };
  const sorted = [...d.candidates].sort(byVotes);
  const first = sorted[0].votes!;
  const second = sorted.length > 1 ? sorted[1].votes! : 0;
  const margin = first - second;
  if (margin === 0) return { ...base, status: 'tie', leader: null, margin: 0, marginPct: 0 };
  return { ...base, status: 'leading', leader: sorted[0], margin, marginPct: margin / total };
}

export interface PartySummary {
  leadingByParty: { party: string; count: number }[];
  tie: number;
  novotes: number;
  missing: number;
  electedByParty: { party: string; count: number }[];
}

function tally(list: string[]): { party: string; count: number }[] {
  const m = new Map<string, number>();
  for (const p of list) m.set(p, (m.get(p) ?? 0) + 1);
  return [...m.entries()].map(([party, count]) => ({ party, count })).sort((a, b) => b.count - a.count || a.party.localeCompare(b.party, 'zh-Hant'));
}

export function summarize(snap: ElectionSnapshot): PartySummary {
  const leading: string[] = [];
  const elected: string[] = [];
  let tie = 0, novotes = 0, missing = 0;
  for (const d of snap.districts) {
    const m = districtMetrics(d);
    if (m.status === 'leading') leading.push(m.leader!.party);
    else if (m.status === 'tie') tie++;
    else if (m.status === 'novotes') novotes++;
    else missing++;
    for (const c of m.elected) elected.push(c.party);
  }
  return { leadingByParty: tally(leading), tie, novotes, missing, electedByParty: tally(elected) };
}

// ---- formatting ----
export const fmtInt = (n: number | null) => (n === null ? '—' : n.toLocaleString('zh-TW'));
export const fmtPct = (r: number | null, digits = 2) => (r === null ? '—' : (r * 100).toFixed(digits) + '%');

export function fmtTaipei(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('zh-TW', {
    timeZone: 'Asia/Taipei', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false,
  }).format(d);
}

// ---- party colours: fixed for major parties, deterministic hash for others ----
const FIXED: Record<string, string> = {
  民主進步黨: '#1b9431',
  中國國民黨: '#1f3fbf',
  台灣民眾黨: '#13a5a5',
  時代力量: '#c99700',
  台灣基進: '#a0522d',
  親民黨: '#e8671c',
  無黨籍及未經政黨推薦: '#6b7280',
};
const POOL = ['#8e44ad', '#c0392b', '#d35400', '#7f8c8d', '#2c3e50', '#b03a76', '#5d6d7e', '#6c3483'];

export function partyColor(party: string): string {
  if (FIXED[party]) return FIXED[party];
  let h = 0;
  for (const ch of party) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return POOL[h % POOL.length];
}

const SHORT: Record<string, string> = {
  民主進步黨: '民進黨',
  中國國民黨: '國民黨',
  台灣民眾黨: '民眾黨',
  無黨籍及未經政黨推薦: '無黨籍',
};
export const partyShort = (p: string) => SHORT[p] ?? p;
