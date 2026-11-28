// Internal data contract (NOT the official CEC format).

export interface Candidate {
  id: string;
  number: number;
  name: string;
  party: string;
  votes: number | null;
  /** true/false only when the official page states it; null = not stated. */
  officiallyElected: boolean | null;
}

export interface District {
  id: string;
  name: string;
  /** 直轄市 / 縣 / 市 */
  kind: 'CM' | 'CO' | 'CI';
  sourceUrl: string;
  /** Official "資料更新時間" of this district's page, ISO 8601 (+08:00). */
  sourceUpdatedAt: string | null;
  countedStations: number | null;
  totalStations: number | null;
  candidates: Candidate[];
  /** Set when the latest fetch of this district failed and older data is kept. */
  fetchError?: string | null;
}

export interface ElectionSnapshot {
  electionId: string;
  electionName: string;
  sourceUrl: string;
  sourceUpdatedAt: string | null;
  fetchedAt: string;
  districts: District[];
}
