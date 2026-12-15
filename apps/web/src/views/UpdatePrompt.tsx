import { useSyncExternalStore } from 'react';
import { Button } from 'react-aria-components';
import { applyUpdate, isUpdateWaiting, subscribeToUpdate } from '../serviceWorker.ts';

/**
 * Offers to load a new version of Larder when one is installed (RISK-06). The page never
 * reloads on its own, so nothing a person is typing is lost.
 * @returns A status region, with the message and an update button while an update waits.
 */
export function UpdatePrompt() {
  const waiting = useSyncExternalStore(subscribeToUpdate, isUpdateWaiting);
  return (
    <div role="status" className="update-prompt">
      {waiting && (
        <>
          <p>A new version of Larder is ready.</p>
          <Button className="button" onPress={applyUpdate}>
            Update now
          </Button>
        </>
      )}
    </div>
  );
}
