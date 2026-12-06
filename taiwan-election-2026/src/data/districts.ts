// County/city codes come from the official tree file
// https://vote.cec.gov.tw/2026-local/assets/def/tree-compiled.2026-local.min.json (_AREAROOT),
// in the official display order.
export const ELECTION_ID = '2026-local-mayor';
export const ELECTION_NAME = '115年地方公職人員選舉 直轄市長、縣市長';
export const ELECTION_YEAR = 2026;
export const CEC_BASE = 'https://vote.cec.gov.tw/2026-local/zh-TW/';
export const CEC_INDEX = CEC_BASE + 'indexP.html';
export const CEC_INDEX_TITLE = '115年地方公職人員選舉';

export interface DistrictDef {
  id: string;
  name: string;
  kind: 'CM' | 'CO' | 'CI';
}

export const DISTRICTS: DistrictDef[] = [
  { id: '63000', name: '臺北市', kind: 'CM' },
  { id: '65000', name: '新北市', kind: 'CM' },
  { id: '68000', name: '桃園市', kind: 'CM' },
  { id: '66000', name: '臺中市', kind: 'CM' },
  { id: '67000', name: '臺南市', kind: 'CM' },
  { id: '64000', name: '高雄市', kind: 'CM' },
  { id: '10004', name: '新竹縣', kind: 'CO' },
  { id: '10005', name: '苗栗縣', kind: 'CO' },
  { id: '10007', name: '彰化縣', kind: 'CO' },
  { id: '10008', name: '南投縣', kind: 'CO' },
  { id: '10009', name: '雲林縣', kind: 'CO' },
  { id: '10010', name: '嘉義縣', kind: 'CO' },
  { id: '10013', name: '屏東縣', kind: 'CO' },
  { id: '10002', name: '宜蘭縣', kind: 'CO' },
  { id: '10015', name: '花蓮縣', kind: 'CO' },
  { id: '10014', name: '臺東縣', kind: 'CO' },
  { id: '10016', name: '澎湖縣', kind: 'CO' },
  { id: '09020', name: '金門縣', kind: 'CO' },
  { id: '09007', name: '連江縣', kind: 'CO' },
  { id: '10017', name: '基隆市', kind: 'CI' },
  { id: '10018', name: '新竹市', kind: 'CI' },
  { id: '10020', name: '嘉義市', kind: 'CI' },
];

/** TC = 候選人得票數; path = c(5) y(2) d(3) v(3) b(4), see computeLink() in the official index_pc2.js. */
export function districtUrl(id: string): string {
  return `${CEC_BASE}TC/${id}000000000000.html`;
}
