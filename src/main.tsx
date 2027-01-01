import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import './index.css';

// Auto-reload once when a new deploy invalidates old hashed JS chunks
const RELOAD_GUARD_KEY = 'brinsharp-chunk-reload-attempted';
window.addEventListener('vite:preloadError', (event) => {
  try {
    if (sessionStorage.getItem(RELOAD_GUARD_KEY)) return;
    sessionStorage.setItem(RELOAD_GUARD_KEY, '1');
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});

// Clear the guard after a clean load so future deploys can also self-heal
window.addEventListener('load', () => {
  try {
    sessionStorage.removeItem(RELOAD_GUARD_KEY);
  } catch {
    // ignore
  }
});

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
);
