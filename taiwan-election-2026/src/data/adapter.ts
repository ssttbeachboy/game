// Parses one official CEC "候選人得票數" HTML fragment
// (e.g. https://vote.cec.gov.tw/2026-local/zh-TW/TC/63000000000000000.html).
// Pure string parsing so it runs in Node (GitHub Actions) and the browser alike.
import type { Candidate, District } from '../types.ts';
import type { DistrictDef } from './districts.ts';

export class ParseError extends Error {}

const ENTITIES: Record<string, string> = { '&nbsp;': ' ', '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&#39;': "'" };

export function textOf(html: string): string {
  return html
    .replace(/<[^>]*>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, (e) => ENTITIES[e.toLowerCase()] ?? e)
    .replace(/\s+/g, ' ')
    .trim();
}

function parseCount(s: string): number | null {
  const t = s.replace(/[,\s]/g, '');
  if (!/^\d+$/.test(t)) return null;
  return Number(t);
}

const MAYOR_TITLE = /(直轄市長|縣長|市長)選舉\s*候選人得票數/;

export function parseDistrictHtml(html: string, def: DistrictDef, year: number, sourceUrl: string): District {
  const titleM = html.match(/vote-table-header-title[\s\S]*?<b>([\s\S]*?)<\/b>/);
  if (!titleM) throw new ParseError('找不到頁面標題');
  const title = textOf(titleM[1]);
  if (!title.startsWith(def.name)) throw new ParseError(`縣市不符：預期 ${def.name}，頁面為「${title}」`);
  if (!MAYOR_TITLE.test(title)) throw new ParseError(`選舉種類不符：「${title}」`);

  const st = html.match(/已送投票所數\s*\/\s*總投票所數\s*[:：]\s*(\d+)\s*\/\s*(\d+)/);
  const countedStations = st ? Number(st[1]) : null;
  const totalStations = st ? Number(st[2]) : null;
  if (countedStations !== null && totalStations !== null && countedStations > totalStations) {
    throw new ParseError(`投票所數異常 ${countedStations}/${totalStations}`);
  }

  let sourceUpdatedAt: string | null = null;
  const tm = html.match(/資料更新時間\s*[:：](?:\s|&nbsp;)*(\d{1,2})\/(\d{1,2})\s+(\d{1,2}):(\d{2})/);
  if (tm) {
    const p = (n: string) => n.padStart(2, '0');
    sourceUpdatedAt = `${year}-${p(tm[1])}-${p(tm[2])}T${p(tm[3])}:${tm[4]}:00+08:00`;
  }

  const thead = html.match(/<thead>([\s\S]*?)<\/thead>/);
  const tbody = html.match(/<tbody>([\s\S]*?)<\/tbody>/);
  if (!thead || !tbody) throw new ParseError('找不到得票表格');
  const headers = [...thead[1].matchAll(/<th\b[^>]*>([\s\S]*?)<\/th>/g)].map((m) => textOf(m[1]));
  const col = (pred: (h: string) => boolean) => headers.findIndex(pred);
  const iNum = col((h) => h === '號次');
  const iName = col((h) => h === '姓名');
  const iVotes = col((h) => h === '得票數');
  const iParty = col((h) => h.includes('政黨'));
  const iElected = col((h) => h.includes('當選'));
  if (iNum < 0 || iName < 0 || iVotes < 0) throw new ParseError(`表頭缺少必要欄位：${headers.join(',')}`);

  const candidates: Candidate[] = [];
  for (const row of tbody[1].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)) {
    const cells = [...row[1].matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
    if (cells.length === 0) continue;
    const number = parseCount(textOf(cells[iNum] ?? ''));
    const name = textOf(cells[iName] ?? '');
    if (number === null || !name) throw new ParseError('候選人號次或姓名缺漏');
    let officiallyElected: boolean | null = null;
    if (iElected >= 0) {
      const c = cells[iElected] ?? '';
      officiallyElected = textOf(c) !== '' || /<img\b/i.test(c);
    } else if (/<img\b[^>]*(alt|title)="[^"]*當選/i.test(row[1])) {
      officiallyElected = true;
    }
    candidates.push({
      id: `${def.id}-${number}`,
      number,
      name,
      party: iParty >= 0 ? textOf(cells[iParty] ?? '') || '—' : '—',
      votes: parseCount(textOf(cells[iVotes] ?? '')),
      officiallyElected,
    });
  }

  const district: District = {
    id: def.id,
    name: def.name,
    kind: def.kind,
    sourceUrl,
    sourceUpdatedAt,
    countedStations,
    totalStations,
    candidates,
    fetchError: null,
  };
  validateDistrict(district);
  return district;
}

export function validateDistrict(d: District): void {
  if (d.candidates.length === 0) throw new ParseError(`${d.name} 沒有候選人資料`);
  const nums = new Set<number>();
  for (const c of d.candidates) {
    if (nums.has(c.number)) throw new ParseError(`${d.name} 號次重複 ${c.number}`);
    nums.add(c.number);
    if (c.votes !== null && (!Number.isInteger(c.votes) || c.votes < 0)) throw new ParseError(`${d.name} 票數不合法`);
  }
  for (const v of [d.countedStations, d.totalStations]) {
    if (v !== null && (!Number.isInteger(v) || v < 0)) throw new ParseError(`${d.name} 投票所數不合法`);
  }
}
