import { Link } from 'react-router';

/**
 * Shown for an address the client has no view for.
 * @returns The not found view.
 */
export function NotFoundView() {
  return (
    <>
      <h1>Page not found</h1>
      <p>
        <Link to="/">Go to the home page</Link>
      </p>
    </>
  );
}
