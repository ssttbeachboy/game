import type { Candidate, District, ElectionSnapshot } from '../types.ts';
import { byVotes, districtMetrics, fmtInt, fmtPct, fmtTaipei, partyColor, partyShort, share, summarize } from '../data/metrics.ts';

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function partyTag(party: string): string {
  return `<span class="ptag" style="--pc:${partyColor(party)}"><i aria-hidden="true"></i>${esc(partyShort(party))}</span>`;
}

export function renderSummary(snap: ElectionSnapshot): string {
  const s = summarize(snap);
  const chips = s.leadingByParty.map((p) => `<li>${partyTag(p.party)}<b class="num">${p.count}</b></li>`).join('');
  const elected = s.electedByParty.length
    ? `<p class="elected-sum">官方標示當選：${s.electedByParty.map((p) => `${partyTag(p.party)} <b class="num">${p.count}</b>`).join('　')}</p>`
    : '';
  return `
    <h2>各黨目前領先縣市數 <small>（領先 ≠ 當選）</small></h2>
    <ul class="lead-chips">${chips || '<li class="muted">尚無任何縣市有有效票</li>'}</ul>
    <p class="lead-other">平手 <b class="num">${s.tie}</b>　尚無有效票 <b class="num">${s.novotes}</b>　資料缺失 <b class="num">${s.missing}</b></p>
    ${elected}`;
}

export type CandidateSort = 'votes' | 'number';

function candidateRow(c: Candidate, total: number | null, maxVotes: number): string {
  const r = share(c, total);
  const w = c.votes !== null && maxVotes > 0 ? (c.votes / maxVotes) * 100 : 0;
  const el = c.officiallyElected === true ? '<span class="elected" title="中選會標示當選">當選</span>' : '';
  return `<li class="cand">
    <div class="cand-head">
      <span class="no num">${c.number}</span>
      <span class="name">${esc(c.name)}</span>${el}
      ${partyTag(c.party)}
      <span class="votes num">${fmtInt(c.votes)}</span>
      <span class="pct num">${fmtPct(r)}</span>
    </div>
    <div class="bar" role="img" aria-label="${esc(c.name)} 得票率 ${fmtPct(r)}"><span style="width:${w.toFixed(2)}%;background:${partyColor(c.party)}"></span></div>
  </li>`;
}

export function renderCard(d: District, sort: CandidateSort): string {
  const m = districtMetrics(d);
  const cands = [...d.candidates].sort(sort === 'votes' ? byVotes : (a, b) => a.number - b.number);
  const maxVotes = Math.max(0, ...d.candidates.map((c) => c.votes ?? 0));
  let status: string;
  if (m.status === 'leading') status = `${partyTag(m.leader!.party)} <b>${esc(m.leader!.name)}</b> 領先 <b class="num">${fmtInt(m.margin)}</b> 票（${fmtPct(m.marginPct)}）`;
  else if (m.status === 'tie') status = '<b>前兩名平手</b>';
  else if (m.status === 'novotes') status = '<span class="muted">尚無有效票</span>';
  else status = '<span class="warn">票數資料缺失</span>';
  const prog = m.progress === null
    ? '<div class="prog muted">開票進度：官方未提供</div>'
    : `<div class="prog"><span>已送投票所 <b class="num">${fmtInt(d.countedStations)}</b> / <span class="num">${fmtInt(d.totalStations)}</span></span><b class="num">${fmtPct(m.progress, 1)}</b>
       <div class="pbar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${(m.progress * 100).toFixed(1)}"><span style="width:${(m.progress * 100).toFixed(2)}%"></span></div></div>`;
  const err = d.fetchError ? `<p class="warn small">⚠ 本縣市最近一次擷取失敗（${esc(d.fetchError)}），顯示先前資料</p>` : '';
  return `<article class="card" data-id="${d.id}">
    <header><h3>${esc(d.name)}</h3><a class="src small" href="${esc(d.sourceUrl)}" target="_blank" rel="noopener">官方頁面 ↗</a></header>
    <p class="status">${status}</p>
    ${prog}
    <ol class="cands">${cands.map((c) => candidateRow(c, m.total, maxVotes)).join('')}</ol>
    <footer class="small muted">有效票合計 <span class="num">${fmtInt(m.total)}</span>　官方資料時間 <span class="num">${fmtTaipei(d.sourceUpdatedAt)}</span></footer>
    ${err}
  </article>`;
}
