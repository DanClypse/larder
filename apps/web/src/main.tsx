import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { RouterProvider } from 'react-router/dom';
import { router } from './router.tsx';
import { registerServiceWorker } from './serviceWorker.ts';
import './styles.css';

// React Aria adds a <style> element for touch handling unless one with this id exists. The
// Content Security Policy blocks inline styles, so styles.css holds the rule and this marker
// stops the injection.
const pressableStyle = document.createElement('meta');
pressableStyle.id = 'react-aria-pressable-style';
document.head.append(pressableStyle);

const container = document.getElementById('root');
if (!container) {
  throw new Error('index.html has no element with id "root".');
}

createRoot(container).render(
  <StrictMode>
    <RouterProvider router={router} />
  </StrictMode>,
);

void registerServiceWorker();
