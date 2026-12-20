import { NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { CreditCard, Eye, Inbox, LayoutDashboard, UserRound, Wrench } from 'lucide-react';
import { Button, EmptyState, Notice, Spinner } from '../../components/ui/index.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useUI } from '../../context/UIContext.jsx';
import { useSeo } from '../../lib/seo.js';

const TABS = [
  { to: '/dashboard', key: 'dash.overview', icon: LayoutDashboard, exact: true },
  { to: '/dashboard/profile', key: 'dash.profile', icon: UserRound },
  { to: '/dashboard/services', key: 'dash.services', icon: Wrench },
  { to: '/dashboard/leads', key: 'dash.leads', icon: Inbox },
  { to: '/dashboard/billing', key: 'dash.billing', icon: CreditCard },
];

export default function DashboardLayout() {
  const { t, locale } = useI18n();
  const { user, profile, loading } = useAuth();
  const { openAuth } = useUI();
  const navigate = useNavigate();

  useSeo({ title: t('dash.title'), description: t('dash.title'), locale, noIndex: true });

  if (loading) return <main className="subpage"><Spinner size={26} label={t('error.loading')} /></main>;

  if (!user) {
    return (
      <main className="subpage">
        <EmptyState
          icon={UserRound}
          title={t('auth.required')}
          body={t('auth.sub')}
          action={<Button onClick={() => openAuth({ role: 'provider', mode: 'login' })}>{t('action.login')}</Button>}
        />
      </main>
    );
  }

  if (profile && profile.role === 'client') {
    return (
      <main className="subpage">
        <EmptyState
          icon={Wrench}
          title={t('dash.notProvider')}
          body={locale === 'fr'
            ? 'Votre compte est un compte client. Creez un compte professionnel pour proposer vos services.'
            : 'حسابك حساب حريف. أنشئ حساباً مهنياً باش تقدّم خدماتك.'}
          action={<Button onClick={() => navigate('/pricing')}>{t('nav.pricing')}</Button>}
        />
      </main>
    );
  }

  if (!profile) return <main className="subpage"><Spinner size={26} label={t('error.loading')} /></main>;

  return (
    <main className="subpage dashboard">
      <div className="section-head">
        <div>
          <span className="overline">{t('dash.title')}</span>
          <h1>{profile.display_name || t('dash.profile')}</h1>
        </div>
        {profile.slug && profile.onboarding_completed ? (
          <a className="text-link" href={`/pro/${profile.slug}`} target="_blank" rel="noreferrer">
            <Eye size={15} aria-hidden="true" />{t('dash.viewPublic')}
          </a>
        ) : null}
      </div>

      {!profile.onboarding_completed ? (
        <Notice tone="warn" title={t('dash.incomplete')}>
          {t('dash.incompleteSub')}
          <div className="notice-action">
            <Button size="sm" onClick={() => navigate('/dashboard/profile')}>{t('dash.completeNow')}</Button>
          </div>
        </Notice>
      ) : null}

      <nav className="dash-tabs">
        {TABS.map(({ to, key, icon: Icon, exact }) => (
          <NavLink key={to} to={to} end={exact}
            className={({ isActive }) => (isActive ? 'dash-tab-active' : undefined)}>
            <Icon size={16} aria-hidden="true" />{t(key)}
          </NavLink>
        ))}
      </nav>

      <Outlet />
    </main>
  );
}

export function RequireProvider({ children }) {
  const { user, profile, loading } = useAuth();
  if (loading) return <Spinner size={22} />;
  if (!user) return <Navigate to="/" replace />;
  if (profile && profile.role === 'client') return <Navigate to="/dashboard" replace />;
  return children;
}
