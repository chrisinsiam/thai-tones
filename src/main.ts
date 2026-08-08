import '@fontsource/cormorant-garamond/latin-400.css';
import '@fontsource/cormorant-garamond/latin-600.css';
import '@fontsource/lora/latin-400.css';
import '@fontsource/lora/latin-400-italic.css';
import '@fontsource/lora/latin-500.css';
import '@fontsource/lora/latin-600.css';
import './style.css';
import { registerRoute, startRouter } from './ui/router.ts';
import { renderHome } from './ui/views/HomeView.ts';
import { createDrillView } from './ui/views/DrillView.ts';
import { renderRoundSummary } from './ui/views/RoundSummaryView.ts';
import { renderSettings } from './ui/views/SettingsView.ts';
import { renderStats } from './ui/views/StatsView.ts';

registerRoute('/', renderHome);
registerRoute('/drill/combined', createDrillView('combined'));
registerRoute('/drill/class', createDrillView('class'));
registerRoute('/drill/livedead', createDrillView('livedead'));
registerRoute('/drill/mark', createDrillView('mark'));
registerRoute('/drill/weak', createDrillView('weakspots'));
// The router matches exact hashes, so each round variant needs its own entry.
registerRoute('/round/combined', createDrillView('combined', { round: true }));
registerRoute('/round/weak', createDrillView('weakspots', { round: true }));
registerRoute('/round-summary', renderRoundSummary);
registerRoute('/stats', renderStats);
registerRoute('/settings', renderSettings);

const app = document.querySelector<HTMLDivElement>('#app')!;
const appInner = document.createElement('div');
appInner.id = 'app-inner';
app.appendChild(appInner);

startRouter(appInner);
