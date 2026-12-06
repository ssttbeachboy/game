import type { ElectionSnapshot } from '../types.ts';
import { validateDistrict } from './adapter.ts';

export class SnapshotError extends Error {}

const isIso = (s: unknown) => typeof s === 'string' && !isNaN(Date.parse(s));

/** Throws if the snapshot is malformed or not for the expected election. */
export function validateSnapshot(x: unknown, expectedElectionId: string): ElectionSnapshot {
  const s = x as ElectionSnapshot;
  if (!s || typeof s !== 'object') throw new SnapshotError('資料格式錯誤');
  if (s.electionId !== expectedElectionId) throw new SnapshotError(`選舉代碼不符：${String(s.electionId)}`);
  if (!isIso(s.fetchedAt)) throw new SnapshotError('缺少擷取時間');
  if (s.sourceUpdatedAt !== null && !isIso(s.sourceUpdatedAt)) throw new SnapshotError('來源時間格式錯誤');
  if (!Array.isArray(s.districts) || s.districts.length === 0) throw new SnapshotError('沒有縣市資料');
  const ids = new Set<string>();
  for (const d of s.districts) {
    if (!d || typeof d.id !== 'string' || ids.has(d.id)) throw new SnapshotError('縣市代碼重複或缺漏');
    ids.add(d.id);
    if (!Array.isArray(d.candidates)) throw new SnapshotError(`${d.name} 候選人資料缺漏`);
    try {
      validateDistrict(d);
    } catch (e) {
      throw new SnapshotError((e as Error).message);
    }
  }
  return s;
}

/** Strip the volatile fetch timestamp so two snapshots can be compared for real data changes. */
export function dataFingerprint(s: ElectionSnapshot): string {
  return JSON.stringify({ ...s, fetchedAt: null });
}
