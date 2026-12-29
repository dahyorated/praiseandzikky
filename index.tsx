
import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import MemoriesPage from './components/MemoriesPage';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error("Could not find root element to mount to");
}

// A tiny path check keeps /memories a standalone page without adding a router.
// Vercel's rewrite sends every /memories/* request back to index.html so the
// SPA fallback works.
const path = window.location.pathname;
const isMemoriesPath = path === '/memories' || path === '/memories/' || path.startsWith('/memories/');

const root = ReactDOM.createRoot(rootElement);
root.render(
  <React.StrictMode>
    {isMemoriesPath ? <MemoriesPage /> : <App />}
  </React.StrictMode>
);
