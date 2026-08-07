import './style.css';
import { registerRoute, startRouter } from './ui/router.ts';
import { renderHome } from './ui/views/HomeView.ts';
import { createDrillView } from './ui/views/DrillView.ts';
import { renderStats } from './ui/views/StatsView.ts';

registerRoute('/', renderHome);
registerRoute('/drill/combined', createDrillView('combined'));
registerRoute('/drill/class', createDrillView('class'));
registerRoute('/drill/livedead', createDrillView('livedead'));
registerRoute('/drill/mark', createDrillView('mark'));
registerRoute('/drill/weak', createDrillView('weakspots'));
registerRoute('/stats', renderStats);

const app = document.querySelector<HTMLDivElement>('#app')!;
const appInner = document.createElement('div');
appInner.id = 'app-inner';
app.appendChild(appInner);

startRouter(appInner);
