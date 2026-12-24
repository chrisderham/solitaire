import './styles.css';
import { App } from './ui/app';
import { suitSymbolsSvg } from './ui/suits';
import { clickOnSlidingTaps } from './ui/tap';
import { tileSymbolsSvg } from './ui/tiles';
import { watchForUpdates } from './ui/updates';

document.body.insertAdjacentHTML('afterbegin', suitSymbolsSvg() + tileSymbolsSvg());

clickOnSlidingTaps(document);
const app = new App();
app.start();
watchForUpdates(() => app.isIdle());
