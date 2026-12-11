import './styles.css';
import { App } from './ui/app';
import { suitSymbolsSvg } from './ui/suits';
import { tileSymbolsSvg } from './ui/tiles';
import { watchForUpdates } from './ui/updates';

document.body.insertAdjacentHTML('afterbegin', suitSymbolsSvg() + tileSymbolsSvg());

const app = new App();
app.start();
watchForUpdates(() => app.isIdle());
