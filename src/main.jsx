import React from 'react';
import ReactDOM from 'react-dom/client';
import { App } from './App.jsx';
import { AppErrorBoundary } from './components/AppErrorBoundary.jsx';
import { ConsentBanner } from './components/ConsentBanner.jsx';
import { EffectsPanel } from './components/EffectsPanel.jsx';
import { LanguageProvider } from './i18n/LanguageContext.jsx';
import { applyConsent } from './lib/consent.js';
import { enableReveal } from './lib/reveal.js';
import './styles/global.css';

enableReveal();
// The AI subdomain: its own bottom bar on a phone (styles/global.css .fx-panel).
if (import.meta.env.VITE_AI_ONLY === 'true') {
  document.documentElement.classList.add('ai-site');
}
applyConsent();

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <LanguageProvider>
      <AppErrorBoundary>
        <App />
      </AppErrorBoundary>
      <ConsentBanner />
      {/* The AI subdomain's effects settings, on every page of it. */}
      {import.meta.env.VITE_AI_ONLY === 'true' ? <EffectsPanel /> : null}
    </LanguageProvider>
  </React.StrictMode>,
);
