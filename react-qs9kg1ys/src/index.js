import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';

function mountApp() {
  const container = document.getElementById('root');
  if (!container) return;
  createRoot(container).render(<App />);
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', mountApp);
} else {
  mountApp();
}
