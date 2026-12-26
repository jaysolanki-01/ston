import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import '@fontsource-variable/inter';
import './index.css';

import { reloadForNewVersion } from './components/common/ErrorBoundary';

// Vite fires this when a lazily loaded page file can't be fetched (tab left open across a deployment).
// Swallow the error only if we are actually reloading; otherwise let it reach the error boundary (friendly message).
window.addEventListener('vite:preloadError', (event) => {
  if (reloadForNewVersion()) event.preventDefault();
});

createRoot(document.getElementById('root')!).render(<App />);
