import { Suspense, lazy, useEffect } from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { Header } from './components/layout/Header.jsx';
import { BottomNav } from './components/layout/BottomNav.jsx';
import { Footer } from './components/layout/Footer.jsx';
import { AuthModal } from './components/AuthModal.jsx';
import { ToastStack } from './components/ToastStack.jsx';
import { Spinner } from './components/ui/index.jsx';
import { useI18n } from './i18n/index.jsx';
import { useUI } from './context/UIContext.jsx';

// Routes are split so a first visit on a slow mobile connection downloads
// the home page only, not the whole dashboard.
const Home = lazy(() => import('./pages/Home.jsx'));
const SearchResults = lazy(() => import('./pages/SearchResults.jsx'));
const ProviderProfile = lazy(() => import('./pages/ProviderProfile.jsx'));
const Pricing = lazy(() => import('./pages/Pricing.jsx'));
const Requests = lazy(() => import('./pages/Requests.jsx'));
const Saved = lazy(() => import('./pages/Saved.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const Guide = lazy(() => import('./pages/Guide.jsx'));
const Legal = lazy(() => import('./pages/Legal.jsx'));
const BillingResult = lazy(() => import('./pages/BillingResult.jsx'));
const ResetPassword = lazy(() => import('./pages/ResetPassword.jsx'));
const NotFound = lazy(() => import('./pages/NotFound.jsx'));
const DashboardLayout = lazy(() => import('./pages/dashboard/DashboardLayout.jsx'));
const Overview = lazy(() => import('./pages/dashboard/Overview.jsx'));
const ProfileEditor = lazy(() => import('./pages/dashboard/ProfileEditor.jsx'));
const ServicesEditor = lazy(() => import('./pages/dashboard/ServicesEditor.jsx'));
const Leads = lazy(() => import('./pages/dashboard/Leads.jsx'));
const Billing = lazy(() => import('./pages/dashboard/Billing.jsx'));

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  return null;
}

export default function App() {
  const { dir } = useI18n();
  const { darkMode, largeText } = useUI();

  return (
    <div className={`app ${darkMode ? 'dark-mode' : ''} ${largeText ? 'large-text' : ''}`} dir={dir}>
      <a className="skip-link" href="#content">تخطَّ إلى المحتوى / Aller au contenu</a>
      <ScrollToTop />
      <Header />

      <div id="content">
        <Suspense fallback={<div className="route-loading"><Spinner size={26} /></div>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/search" element={<SearchResults />} />
            <Route path="/pro/:slug" element={<ProviderProfile />} />
            <Route path="/pricing" element={<Pricing />} />
            <Route path="/requests" element={<Requests />} />
            <Route path="/saved" element={<Saved />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/guide" element={<Guide />} />
            <Route path="/legal/:doc" element={<Legal />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/billing/success" element={<BillingResult outcome="success" />} />
            <Route path="/billing/failed" element={<BillingResult outcome="failed" />} />
            <Route path="/dashboard" element={<DashboardLayout />}>
              <Route index element={<Overview />} />
              <Route path="profile" element={<ProfileEditor />} />
              <Route path="services" element={<ServicesEditor />} />
              <Route path="leads" element={<Leads />} />
              <Route path="billing" element={<Billing />} />
            </Route>
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </div>

      <Footer />
      <BottomNav />
      <AuthModal />
      <ToastStack />
    </div>
  );
}
