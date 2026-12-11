// New versions arrive by themselves. The service worker (registered by vite-plugin-pwa) installs an
// update in the background and takes over; this reloads the page quietly the next time the app is
// put away, so she never sees a prompt and the game (already saved) is exactly where she left it.

export function watchForUpdates(isIdle: () => boolean): void {
  if (!('serviceWorker' in navigator)) {
    return;
  }
  let controlled = navigator.serviceWorker.controller !== null;
  let updated = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    // The very first install also fires this; only a replacement counts as an update.
    if (controlled) {
      updated = true;
    }
    controlled = true;
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && updated && isIdle()) {
      window.location.reload();
    }
  });
}
