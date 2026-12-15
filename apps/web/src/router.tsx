import { createBrowserRouter, redirect } from 'react-router';
import { isSetupNeeded } from './api.ts';
import { HomeView } from './views/HomeView.tsx';
import { Layout } from './views/Layout.tsx';
import { NotFoundView } from './views/NotFoundView.tsx';
import { SetupView } from './views/SetupView.tsx';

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
        loader: async () => ((await isSetupNeeded()) ? redirect('/setup') : null),
        element: <HomeView />,
      },
      {
        path: 'setup',
        loader: async () => ((await isSetupNeeded()) ? null : redirect('/')),
        element: <SetupView />,
      },
      { path: '*', element: <NotFoundView /> },
    ],
  },
]);
