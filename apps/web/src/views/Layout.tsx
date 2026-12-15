import { Outlet } from 'react-router';
import { UpdatePrompt } from './UpdatePrompt.tsx';

/**
 * Frame of every view: a header with the product name and the update prompt, and a `main`
 * landmark for the view, which brings its own `h1`.
 * @returns The layout with the current view inside.
 */
export function Layout() {
  return (
    <>
      <header className="app-header">
        <p className="app-name">Larder</p>
      </header>
      <UpdatePrompt />
      <main className="app-main">
        <Outlet />
      </main>
    </>
  );
}
