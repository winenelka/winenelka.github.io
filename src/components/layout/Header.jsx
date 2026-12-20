import { useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import {
  BookOpen, Briefcase, Heart, Menu, Navigation, Search, Settings, Tag, UserRound, X,
} from 'lucide-react';
import { useI18n, LOCALES } from '../../i18n/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useUI } from '../../context/UIContext.jsx';

export const NAV_ITEMS = [
  { to: '/', key: 'nav.home', icon: Search, exact: true },
  { to: '/requests', key: 'nav.requests', icon: Briefcase },
  { to: '/saved', key: 'nav.saved', icon: Heart },
  { to: '/dashboard', key: 'nav.dashboard', icon: UserRound },
  { to: '/pricing', key: 'nav.pricing', icon: Tag },
  { to: '/guide', key: 'nav.guide', icon: BookOpen },
  { to: '/settings', key: 'nav.settings', icon: Settings },
];

export function Header() {
  const { t, locale, setLocale } = useI18n();
  const { user, profile, signOut } = useAuth();
  const { openAuth, notify } = useUI();
  const [menuOpen, setMenuOpen] = useState(false);
  const navigate = useNavigate();

  const nextLocale = LOCALES.find((l) => l.code !== locale) ?? LOCALES[0];

  async function handleLogout() {
    await signOut();
    notify(t('auth.loggedOut'), 'success');
    navigate('/');
  }

  return (
    <header className="topbar">
      <button
        className="iconbtn mobile-menu"
        onClick={() => setMenuOpen((v) => !v)}
        aria-expanded={menuOpen}
        aria-label={t('nav.home')}
      >
        {menuOpen ? <X size={21} /> : <Menu size={21} />}
      </button>

      <Link to="/" className="brand" onClick={() => setMenuOpen(false)}>
        <span className="brandmark"><Navigation size={23} /></span>
        <span>
          <b>{t('app.name')}</b>
          <small>{t('app.tagline')}</small>
        </span>
      </Link>

      <nav className="toplinks" aria-label="primary">
        {NAV_ITEMS.map(({ to, key, icon: Icon, exact }) => (
          <NavLink key={to} to={to} end={exact}
            className={({ isActive }) => (isActive ? 'navactive' : undefined)}>
            <Icon size={17} aria-hidden="true" />
            {t(key)}
          </NavLink>
        ))}
      </nav>

      <div className="head-actions">
        <button
          className="iconbtn lang-btn"
          onClick={() => setLocale(nextLocale.code)}
          title={nextLocale.label}
          aria-label={nextLocale.label}
        >
          {nextLocale.code.toUpperCase()}
        </button>

        {user ? (
          <div className="account-menu">
            <Link to="/dashboard" className="login-btn" title={profile?.display_name ?? user.email}>
              <UserRound size={17} aria-hidden="true" />
              <span>{profile?.display_name?.split(' ')[0] ?? t('nav.dashboard')}</span>
            </Link>
            <button className="iconbtn" onClick={handleLogout} title={t('action.logout')} aria-label={t('action.logout')}>
              <X size={18} />
            </button>
          </div>
        ) : (
          <button className="login-btn" onClick={() => openAuth({ mode: 'login' })}>
            <UserRound size={17} aria-hidden="true" />
            <span>{t('action.login')}</span>
          </button>
        )}
      </div>

      {menuOpen ? (
        <div className="mobile-nav">
          {NAV_ITEMS.map(({ to, key, icon: Icon, exact }) => (
            <NavLink key={to} to={to} end={exact} onClick={() => setMenuOpen(false)}
              className={({ isActive }) => (isActive ? 'navactive' : undefined)}>
              <Icon size={18} aria-hidden="true" />
              {t(key)}
            </NavLink>
          ))}
        </div>
      ) : null}
    </header>
  );
}
