import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import App from './App.jsx';
import { ErrorBoundary } from './components/ErrorBoundary.jsx';
import { I18nProvider } from './i18n/index.jsx';
import { UIProvider } from './context/UIContext.jsx';
import { AuthProvider } from './context/AuthContext.jsx';
import { ReferenceProvider } from './context/ReferenceContext.jsx';
import './styles/index.css';

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <I18nProvider>
        <UIProvider>
          <AuthProvider>
            <ReferenceProvider>
              <BrowserRouter>
                <App />
              </BrowserRouter>
            </ReferenceProvider>
          </AuthProvider>
        </UIProvider>
      </I18nProvider>
    </ErrorBoundary>
  </StrictMode>,
);
