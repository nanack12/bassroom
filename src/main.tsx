import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import { registerPwa } from './infrastructure/pwa/register';
import './styles/theme.css';
import './styles/layout.css';
import './styles/tuner.css';
import './styles/instrument.css';
import './styles/dialogs.css';
import './styles/responsive.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
void registerPwa();
