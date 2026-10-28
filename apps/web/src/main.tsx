import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './styles/fonts.js';
import './styles/tokens.css';
import { App } from './App.js';
import { Embed } from './components/Embed.js';
import './styles/app.css';
import './testApi.js';

const rootEl = document.getElementById('root');
if (!rootEl) {
  throw new Error('Swara: #root element not found');
}

createRoot(rootEl).render(
  <StrictMode>{window.location.pathname.startsWith('/embed/') ? <Embed /> : <App />}</StrictMode>,
);
