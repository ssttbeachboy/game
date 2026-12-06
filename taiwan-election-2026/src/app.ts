import type { District, ElectionSnapshot } from './types.ts';
import { SnapshotClient, type FetchOutcome } from './data/client.ts';
import { districtMetrics, fmtTaipei } from './data/metrics.ts';
import { CEC_INDEX } from './data/districts.ts';
import { renderCard, renderSummary, type CandidateSort } from './components/render.ts';

export interface AppOptions {
  dataUrl: string;
  demo: boolean;
  pollMs: number;
  electionId: string;
}

type Scope = 'six' | 'all';
type DistrictSort = 'official' | 'margin' | 'progress';

const STALE_MS = 12 * 60_000;
const $ = <T extends HTMLElement>(sel: string) => document.querySelector(sel) as T;

function load<T extends string>(k: string, def: T, allowed: readonly T[]): T {
  try {
    const v = localStorage.getItem('te26.' + k) as T | null;
    return v && allowed.includes(v) ? v : def;
  } catch {
    return def;
  }
}
function save(k: string, v: string) {
  try {
    localStorage.setItem('te26.' + k, v);
  } catch {
    /* ignore */
  }
}

function shell(demo: boolean): string {
  return `
  ${demo ? '<div class="demo-banner" role="alert">DEMO 示範頁：以下全部為虛構資料，不是開票結果</div>' : ''}
  <header class="top">
    <div>
      <h1>2026 縣市長選舉 即時開票${demo ? ' <span class="demo-tag">DEMO</span>' : ''}</h1>
      <p class="sub">115年地方公職人員選舉・直轄市長／縣市長・<strong>非官方</strong>資訊整理，結果以<a href="${CEC_INDEX}" target="_blank" rel="noopener">中央選舉委員會</a>公告為準；本站不宣布當選。</p>
    </div>
    <button id="refresh" type="button">立即刷新</button>
  </header>
  <div id="times" class="times" aria-live="polite"></div>
  <div id="alert" class="alert" role="status" hidden></div>
  <section id="summary" class="summary" aria-label="政黨領先統計"></section>
  <section class="controls" aria-label="篩選與排序">
    <label>搜尋縣市 <input id="q" type="search" placeholder="例如：臺中、花蓮" autocomplete="off"></label>
    <label>範圍 <select id="scope"><option value="six">六都</option><option value="all">全部 22 縣市</option></select></label>
    <label>縣市排序 <select id="dsort"><option value="official">官方順序</option><option value="margin">領先差距（小→大）</option><option value="progress">開票進度（高→低）</option></select></label>
    <label>候選人排序 <select id="csort"><option value="votes">得票數</option><option value="number">號次</option></select></label>
    <span id="count" class="muted small"></span>
  </section>
  <main id="cards" class="cards"></main>
  <footer class="foot small muted">
    <p>資料來源：<a href="${CEC_INDEX}" target="_blank" rel="noopener">中央選舉委員會 115年選舉計票資訊查詢網站</a>（依<a href="https://web.cec.gov.tw/central/article/21322" target="_blank" rel="noopener">網站資料開放宣言</a>引用）。得票數為已完成投票所之累計資料。</p>
    <p>得票率＝候選人得票數 ÷ 該縣市所有候選人得票合計；開票進度＝已送投票所數 ÷ 總投票所數。政黨顏色僅輔助辨識，一律附文字標籤。</p>
    <p>更新方式：GitHub Actions 約每 2 分鐘擷取一次官方資料並發布，再經 GitHub Pages 部署，實際延遲約 3–6 分鐘；本頁每 30 秒檢查一次。</p>
  </footer>`;
}

export function startApp(opts: AppOptions) {
  $('#app').innerHTML = shell(opts.demo);
  const client = new SnapshotClient(opts.dataUrl, opts.electionId);
  const state = {
    scope: load<Scope>('scope', 'six', ['six', 'all']),
    dsort: load<DistrictSort>('dsort', 'official', ['official', 'margin', 'progress']),
    csort: load<CandidateSort>('csort', 'votes', ['votes', 'number']),
    query: '',
    lastAttempt: null as Date | null,
  };

  for (const [id, key] of [['#scope', 'scope'], ['#dsort', 'dsort'], ['#csort', 'csort']] as const) {
    const el = $<HTMLSelectElement>(id);
    el.value = state[key];
    el.addEventListener('change', () => {
      (state as Record<string, unknown>)[key] = el.value;
      save(key, el.value);
      render();
    });
  }
  $<HTMLInputElement>('#q').addEventListener('input', (e) => {
    state.query = (e.target as HTMLInputElement).value.trim().replace(/台/g, '臺');
    render();
  });
  const btn = $<HTMLButtonElement>('#refresh');
  btn.addEventListener('click', () => void tick());

  function visible(snap: ElectionSnapshot): District[] {
    let list = snap.districts.map((d, i) => ({ d, i, m: districtMetrics(d) }));
    if (state.query) list = list.filter((x) => x.d.name.includes(state.query));
    else if (state.scope === 'six') list = list.filter((x) => x.d.kind === 'CM');
    if (state.dsort === 'margin') {
      // closest races first; races without a margin go last
      list.sort((a, b) => (a.m.marginPct ?? Infinity) - (b.m.marginPct ?? Infinity) || a.i - b.i);
    } else if (state.dsort === 'progress') {
      list.sort((a, b) => (b.m.progress ?? -1) - (a.m.progress ?? -1) || a.i - b.i);
    }
    return list.map((x) => x.d);
  }

  function renderStatus(snap: ElectionSnapshot | null, err: FetchOutcome | null) {
    const parts: string[] = [];
    parts.push(`<span>官方資料時間：<b class="num">${fmtTaipei(snap?.sourceUpdatedAt ?? null)}</b></span>`);
    parts.push(`<span>本站最近成功取得官方資料：<b class="num">${fmtTaipei(snap?.fetchedAt ?? null)}</b></span>`);
    parts.push(`<span>本頁最近檢查：<b class="num">${state.lastAttempt ? fmtTaipei(state.lastAttempt.toISOString()) : '—'}</b></span>`);
    $('#times').innerHTML = parts.join('');
    const alerts: string[] = [];
    if (err && !err.ok && err.kind !== 'busy') {
      alerts.push(err.kind === 'notfound' && !snap ? '' : `更新失敗：${err.message}。${snap ? '目前顯示上次成功取得的資料。' : ''}`);
    }
    if (snap && !opts.demo && Date.now() - Date.parse(snap.fetchedAt) > STALE_MS) {
      alerts.push(`資料延遲：本站已超過 ${Math.round((Date.now() - Date.parse(snap.fetchedAt)) / 60000)} 分鐘未取得新的官方資料，請以<a href="${CEC_INDEX}" target="_blank" rel="noopener">中選會官網</a>為準。`);
    }
    const a = alerts.filter(Boolean);
    const box = $('#alert');
    box.hidden = a.length === 0;
    box.innerHTML = a.map((x) => `<p>⚠ ${x}</p>`).join('');
  }

  function render() {
    const snap = client.last;
    renderStatus(snap, client.lastError);
    const main = $('#cards');
    if (!snap) {
      $('#summary').innerHTML = '';
      const e = client.lastError && !client.lastError.ok ? client.lastError : null;
      main.innerHTML = `<div class="empty"><h2>${e?.kind === 'notfound' ? '資料尚未取得' : e ? '暫時無法取得資料' : '載入中…'}</h2>
        <p>${e ? '本站尚未取得可用的官方開票資料。' : ''}請直接查看<a href="${CEC_INDEX}" target="_blank" rel="noopener">中選會計票資訊網站</a>。</p></div>`;
      return;
    }
    $('#summary').innerHTML = renderSummary(snap);
    const list = visible(snap);
    main.innerHTML = list.length ? list.map((d) => renderCard(d, state.csort)).join('') : '<p class="empty">找不到符合的縣市</p>';
    $('#count').textContent = `顯示 ${list.length} / ${snap.districts.length} 縣市`;
  }

  let timer: number | undefined;
  async function tick() {
    if (client.busy) return;
    clearTimeout(timer);
    btn.disabled = true;
    btn.textContent = '更新中…';
    state.lastAttempt = new Date();
    await client.refresh();
    btn.disabled = false;
    btn.textContent = '立即刷新';
    render();
    timer = window.setTimeout(tick, opts.pollMs);
  }
  // keep the "delay" warning current even when nothing new arrives
  setInterval(() => renderStatus(client.last, client.lastError), 30_000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') void tick();
  });
  render();
  void tick();
}
