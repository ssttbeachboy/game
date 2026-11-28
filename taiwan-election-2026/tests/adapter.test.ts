import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseDistrictHtml, ParseError } from '../src/data/adapter.ts';
import { DISTRICTS, districtUrl } from '../src/data/districts.ts';

const html = readFileSync(new URL('./fixtures/TC-63000-2026-11-28-1631.html', import.meta.url), 'utf8');
const taipei = DISTRICTS[0];

describe('parseDistrictHtml (real CEC page, 2026-11-28 16:31)', () => {
  const d = parseDistrictHtml(html, taipei, 2026, districtUrl('63000'));
  it('reads stations and time', () => {
    expect(d.countedStations).toBe(0);
    expect(d.totalStations).toBe(1790);
    expect(d.sourceUpdatedAt).toBe('2026-11-28T16:31:00+08:00');
  });
  it('reads all candidates', () => {
    expect(d.candidates.map((c) => c.number)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(d.candidates[2]).toMatchObject({ name: '沈伯洋', party: '民主進步黨', votes: 0, officiallyElected: null });
    expect(d.candidates[4]).toMatchObject({ name: '蔣萬安', party: '中國國民黨' });
  });
  it('parses thousands separators and an elected column', () => {
    const h = html
      .replace('<th scope="col"', '<th scope="col">當選註記</th><th scope="col"')
      .replace(/<tr>\s*<td>\s*1\s*<\/td>/, '<tr><td><img alt="當選"></td><td>1</td>')
      .replace(/<tr>\s*<td>\s*2\s*<\/td>/, '<tr><td></td><td>2</td>')
      .replace(/<tr>\s*<td>\s*(\d)\s*<\/td>/g, '<tr><td></td><td>$1</td>')
      .replace(/<td class="numeric">\s*0\s*<\/td>/, '<td class="numeric">1,234,567</td>');
    const x = parseDistrictHtml(h, taipei, 2026, '');
    expect(x.candidates[0].votes).toBe(1234567);
    expect(x.candidates[0].officiallyElected).toBe(true);
    expect(x.candidates[1].officiallyElected).toBe(false);
  });
  it('treats non-numeric votes as missing, not zero', () => {
    const h = html.replace(/<td class="numeric">\s*0\s*<\/td>/, '<td class="numeric">-</td>');
    expect(parseDistrictHtml(h, taipei, 2026, '').candidates[0].votes).toBeNull();
  });
  it('rejects the wrong county or election type', () => {
    expect(() => parseDistrictHtml(html, DISTRICTS[1], 2026, '')).toThrow(ParseError);
    expect(() => parseDistrictHtml(html.replace('直轄市長選舉', '直轄市議員選舉'), taipei, 2026, '')).toThrow(/選舉種類/);
  });
  it('rejects broken / empty pages', () => {
    expect(() => parseDistrictHtml('<html>系統維護中</html>', taipei, 2026, '')).toThrow(ParseError);
    expect(() => parseDistrictHtml(html.replace('0/1790', '1791/1790'), taipei, 2026, '')).toThrow(/投票所/);
    const dup = html.replace(/<td>\s*2\s*<\/td>/, '<td>1</td>');
    expect(() => parseDistrictHtml(dup, taipei, 2026, '')).toThrow(/重複/);
  });
});
