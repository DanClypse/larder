import { createBrowserRouter, redirect } from 'react-router';
import { ApiRequestError, isSetupNeeded } from './api.ts';
import { HomeView } from './views/HomeView.tsx';
import { Layout } from './views/Layout.tsx';
import { NotFoundView } from './views/NotFoundView.tsx';
import { SetupView } from './views/SetupView.tsx';

/**
 * Asks whether the instance needs setup. Offline the answer is unknown, and the requested view
 * opens from the cached app shell (AC-41).
 * @returns The answer, or undefined when the server cannot be reached.
 * @throws {@link ApiRequestError} When the server answers with an error.
 */
async function setupNeededIfOnline(): Promise<boolean | undefined> {
  try {
    return await isSetupNeeded();
  } catch (error) {
    if (error instanceof ApiRequestError && error.code === 'network') return undefined;
    throw error;
  }
}

/**
 * The client's routes. Until the instance is set up, the home route sends people to `/setup`
 * (AC-07); once it is, `/setup` sends them home.
 */
export const router = createBrowserRouter([
  {
    element: <Layout />,
    // Shown while the first view's data loads.
    hydrateFallbackElement: (
      <main className="app-main">
        <p role="status">Loading Larder</p>
      </main>
    ),
    children: [
      {
        index: true,
        loader: async () => ((await setupNeededIfOnline()) === true ? redirect('/setup') : null),
        element: <HomeView />,
      },
      {
        path: 'setup',
        loader: async () => ((await setupNeededIfOnline()) === false ? redirect('/') : null),
        element: <SetupView />,
      },
      { path: '*', element: <NotFoundView /> },
    ],
  },
]);
