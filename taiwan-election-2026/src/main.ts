import './styles.css';
import { startApp } from './app.ts';
import { ELECTION_ID } from './data/districts.ts';

startApp({ dataUrl: import.meta.env.BASE_URL + 'data/mayor-2026.json', demo: false, pollMs: 30_000, electionId: ELECTION_ID });
