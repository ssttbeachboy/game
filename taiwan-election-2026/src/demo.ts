import './styles.css';
import { startApp } from './app.ts';

// Fictional data only. Different electionId so it can never be loaded by the real page.
startApp({ dataUrl: import.meta.env.BASE_URL + 'demo.json', demo: true, pollMs: 30_000, electionId: 'DEMO-fictional' });
