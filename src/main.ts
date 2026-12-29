import './styles.css';
import { App } from './ui/app';
import { loadSettings } from './ui/storage';
import { suitSymbolsSvg } from './ui/suits';
import { clickOnSlidingTaps } from './ui/tap';
import { tileSymbolsSvg } from './ui/tiles';
import { watchForUpdates } from './ui/updates';
import { countOpenings, setUsageOn, watchErrors } from './ui/usage';

// First, so that an error while starting is counted too.
setUsageOn(loadSettings().usage);
watchErrors();

document.body.insertAdjacentHTML('afterbegin', suitSymbolsSvg() + tileSymbolsSvg());

clickOnSlidingTaps(document);
const app = new App();
app.start();
watchForUpdates(() => app.isIdle());
countOpenings();
