import { Workbox } from 'workbox-window';

/** Called when an update starts or stops waiting. */
type Listener = () => void;

const listeners = new Set<Listener>();
let workbox: Workbox | undefined;
let updateWaiting = false;

/**
 * Registers the service worker that keeps the app shell for offline starts (AC-41). Only
 * production builds have one; in development and in browsers without service workers this
 * does nothing.
 * @returns A promise that settles once registration was attempted.
 */
export async function registerServiceWorker(): Promise<void> {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  workbox = new Workbox('/sw.js');
  // A new version is installed and waits for the person to accept it (RISK-06). The first
  // install has no controller and nothing to replace, so it never asks.
  workbox.addEventListener('waiting', () => {
    if (navigator.serviceWorker.controller === null) return;
    updateWaiting = true;
    for (const listener of listeners) listener();
  });
  try {
    await workbox.register();
  } catch (error) {
    // The app keeps working online without a service worker.
    console.warn('The service worker could not be registered.', error);
  }
}

/**
 * Subscribes to changes of {@link isUpdateWaiting}, for `useSyncExternalStore`.
 * @param listener Called when the value changes.
 * @returns A function that ends the subscription.
 */
export function subscribeToUpdate(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/**
 * Tells whether a new version of the app is installed and waits for {@link applyUpdate}.
 * @returns True while an update waits.
 */
export function isUpdateWaiting(): boolean {
  return updateWaiting;
}

/**
 * Activates the waiting version and reloads the page once it controls it. Changes kept on the
 * device are not touched.
 */
export function applyUpdate(): void {
  if (workbox === undefined) return;
  workbox.addEventListener('controlling', () => {
    window.location.reload();
  });
  workbox.messageSkipWaiting();
}
