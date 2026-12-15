// Larder's service worker: precaches the app shell so the app starts offline (AC-41) and waits
// for the person to accept an update (RISK-06). The build injects the precache list.
import {
  cleanupOutdatedCaches,
  createHandlerBoundToURL,
  precacheAndRoute,
} from 'workbox-precaching';
import type { PrecacheEntry } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

declare const self: ServiceWorkerGlobalScope & {
  /** Precache list that vite-plugin-pwa writes into the built file. */
  __WB_MANIFEST: (PrecacheEntry | string)[];
};

precacheAndRoute(self.__WB_MANIFEST);
cleanupOutdatedCaches();

// Every page of the client is the same app shell; API requests always go to the network.
registerRoute(
  new NavigationRoute(createHandlerBoundToURL('/index.html'), { denylist: [/^\/api\//u] }),
);

// A new version waits until the person accepts the update prompt, which sends this message.
self.addEventListener('message', (event) => {
  if (isSkipWaiting(event.data)) {
    void self.skipWaiting();
  }
});

/**
 * Tells whether a message from a page is workbox-window's `messageSkipWaiting()`.
 * @param data The message data.
 * @returns True for `{ type: 'SKIP_WAITING' }`.
 */
function isSkipWaiting(data: unknown): boolean {
  return (
    typeof data === 'object' && data !== null && 'type' in data && data.type === 'SKIP_WAITING'
  );
}
