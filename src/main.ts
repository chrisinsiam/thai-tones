import './style.css';
import { registerRoute, startRouter } from './ui/router.ts';
import { renderHome } from './ui/views/HomeView.ts';
import { renderCombinedDrill } from './ui/views/CombinedDrillView.ts';
import { renderClassDrill } from './ui/views/ClassDrillView.ts';
import { renderLiveDeadDrill } from './ui/views/LiveDeadDrillView.ts';
import { renderMarkDrill } from './ui/views/MarkDrillView.ts';
import { renderStats } from './ui/views/StatsView.ts';

registerRoute('/', renderHome);
registerRoute('/drill/combined', renderCombinedDrill);
registerRoute('/drill/class', renderClassDrill);
registerRoute('/drill/livedead', renderLiveDeadDrill);
registerRoute('/drill/mark', renderMarkDrill);
registerRoute('/stats', renderStats);

startRouter(document.querySelector<HTMLDivElement>('#app')!);
