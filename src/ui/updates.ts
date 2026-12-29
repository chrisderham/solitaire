// New versions arrive by themselves, and nothing ever prompts her. The service worker (registered by
// vite-plugin-pwa) installs an update in the background and takes over at once (skipWaiting and
// clientsClaim), but the page on screen keeps running the version it started with until it reloads.
//
// The browser only looks for a new version when the page loads, and Android keeps an installed app
// alive in the background: tapping its icon usually brings back the same page, so it could go days
// without looking. This looks each time the app comes back to the screen, and hourly while it stays
// open.
//
// Once a new version has taken over, the page reloads quietly: at once if that happens just after the
// app was opened and nothing has been touched yet (a quick blink; the game is already saved), and
// otherwise the next time the app is put away, so nothing ever changes under her finger. A sheet left open (the
// About page, say) comes back open, so it must not stop the reload: it once did, and a phone stayed on an old version.

// How soon after the app is opened a new version may still reload it in front of her.
const FRESH_MS = 20 * 1000;
// The longest an open app goes without looking.
const CHECK_EVERY_MS = 60 * 60 * 1000;
// The shortest gap between looks, so flicking between apps doesn't fetch it again and again.
const MIN_GAP_MS = 60 * 1000;

export function watchForUpdates(isIdle: () => boolean): void {
  if (!('serviceWorker' in navigator)) {
    return;
  }
  const worker = navigator.serviceWorker;
  let controlled = worker.controller !== null;
  let updated = false;
  // Loading the page counts as opening the app, and loading it looks for a new version as well.
  let shownAt = Date.now();
  let lastLook = Date.now();
  let touched = false;

  async function look(): Promise<void> {
    lastLook = Date.now();
    try {
      const registration = await worker.getRegistration();
      if (registration) {
        await registration.update();
      }
    } catch {
      // Offline, or the site can't be reached: the next look tries again.
    }
  }

  function reloadIfJustOpened(): void {
    const justOpened = !touched && Date.now() - shownAt < FRESH_MS;
    if (updated && justOpened && !document.hidden && isIdle()) {
      window.location.reload();
    }
  }

  worker.addEventListener('controllerchange', () => {
    // The very first install also fires this; only a replacement counts as an update.
    if (controlled) {
      updated = true;
      reloadIfJustOpened();
    }
    controlled = true;
  });

  // Any tap or key press means she has started, so a reload waits until the app is put away.
  document.addEventListener('pointerdown', () => {
    touched = true;
  }, true);
  document.addEventListener('keydown', () => {
    touched = true;
  }, true);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (updated && isIdle()) {
        window.location.reload();
      }
      return;
    }
    shownAt = Date.now();
    touched = false;
    // An update that arrived while she was busy, and wasn't taken when the app was put away.
    reloadIfJustOpened();
    if (Date.now() - lastLook >= MIN_GAP_MS) {
      void look();
    }
  });

  window.setInterval(() => {
    if (!document.hidden && Date.now() - lastLook >= MIN_GAP_MS) {
      void look();
    }
  }, CHECK_EVERY_MS);
}
