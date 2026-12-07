import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AuthProvider } from '@apta/pms-ui-auth';
import '@apta/pms-ui-core/styles.css';
import '@apta/pms-ui-auth/styles.css';
import '@apta/pms-ui-direct/styles.css';
import '@apta/pms-ui-settings/styles.css';
import './theme.css';
import { authKit } from './api';
import { App } from './App';
import { installOrgChartTouchPan } from './touchPan';

installOrgChartTouchPan();

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AuthProvider kit={authKit}>
      <App />
    </AuthProvider>
  </StrictMode>,
);
