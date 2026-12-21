import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { useTunerStore } from './application/tunerStore';
import { registerPwa } from './infrastructure/pwa/register';
import './styles/theme.css';
import './styles/layout.css';
import './styles/tuner.css';
import './styles/instrument.css';
import './styles/dialogs.css';
import './styles/responsive.css';

const systemTheme = window.matchMedia('(prefers-color-scheme: dark)');
const themeColor = document.querySelector<HTMLMetaElement>('meta[name="theme-color"]');

function applyTheme() {
  const { theme, palette } = useTunerStore.getState();
  const root = document.documentElement;
  root.dataset.theme = theme === 'system' ? (systemTheme.matches ? 'dark' : 'light') : theme;
  root.dataset.palette = palette;
  if (themeColor) themeColor.content = getComputedStyle(root).getPropertyValue('--bg').trim();
}

applyTheme();
systemTheme.addEventListener('change', applyTheme);
useTunerStore.subscribe((state, previous) => {
  if (state.theme !== previous.theme || state.palette !== previous.palette) applyTheme();
});

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
void registerPwa();
