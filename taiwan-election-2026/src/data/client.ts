import type { ElectionSnapshot } from '../types.ts';
import { SnapshotError, validateSnapshot } from './snapshot.ts';

export type FetchOutcome =
  | { ok: true; snapshot: ElectionSnapshot }
  | { ok: false; kind: 'notfound' | 'http' | 'timeout' | 'network' | 'invalid' | 'busy'; message: string };

/**
 * Fetches the published snapshot. Never issues overlapping requests, and a failed or
 * invalid response never replaces the last good snapshot (`last`).
 */
export class SnapshotClient {
  last: ElectionSnapshot | null = null;
  lastError: FetchOutcome | null = null; // null after a success
  private inFlight = false;

  constructor(
    private url: string,
    private electionId: string,
    private fetchImpl: typeof fetch = (...a) => fetch(...a),
    private timeoutMs = 10_000,
  ) {}

  get busy() {
    return this.inFlight;
  }

  async refresh(): Promise<FetchOutcome> {
    if (this.inFlight) return { ok: false, kind: 'busy', message: '更新中' };
    this.inFlight = true;
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), this.timeoutMs);
    let out: FetchOutcome;
    try {
      const sep = this.url.includes('?') ? '&' : '?';
      const res = await this.fetchImpl(`${this.url}${sep}t=${Date.now()}`, { cache: 'no-store', signal: ctrl.signal });
      if (res.status === 404) out = { ok: false, kind: 'notfound', message: '資料尚未發布' };
      else if (!res.ok) out = { ok: false, kind: 'http', message: `HTTP ${res.status}${res.status === 429 ? '（請求過多）' : ''}` };
      else {
        let body: unknown;
        try {
          body = await res.json();
        } catch {
          throw Object.assign(new Error('JSON 解析失敗'), { invalid: true });
        }
        const snap = validateSnapshot(body, this.electionId);
        // Reject a snapshot older than the one we already show (out-of-order CDN copy).
        if (this.last && Date.parse(snap.fetchedAt) < Date.parse(this.last.fetchedAt)) {
          out = { ok: true, snapshot: this.last };
        } else {
          this.last = snap;
          out = { ok: true, snapshot: snap };
        }
      }
    } catch (e) {
      const err = e as Error & { invalid?: boolean };
      if (err.name === 'AbortError') out = { ok: false, kind: 'timeout', message: '連線逾時' };
      else if (err.invalid || err instanceof SnapshotError) out = { ok: false, kind: 'invalid', message: `資料驗證失敗：${err.message}` };
      else out = { ok: false, kind: 'network', message: `網路錯誤：${err.message}` };
    } finally {
      clearTimeout(timer);
      this.inFlight = false;
    }
    this.lastError = out.ok ? null : out;
    return out;
  }
}
