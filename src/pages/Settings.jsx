import { Link } from 'react-router-dom';
import {
  ArrowLeft, BookOpen, Globe, LogOut, ShieldCheck, Type, UserRound,
} from 'lucide-react';
import { Toggle } from '../components/ui/index.jsx';
import { useI18n, LOCALES } from '../i18n/index.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { useUI } from '../context/UIContext.jsx';
import { useSeo } from '../lib/seo.js';

export default function Settings() {
  const { t, locale, setLocale } = useI18n();
  const { user, signOut } = useAuth();
  const { darkMode, setDarkMode, largeText, setLargeText, notify, openAuth } = useUI();

  useSeo({ title: t('settings.title'), description: '', locale, noIndex: true });

  return (
    <main className="subpage narrow">
      <div className="section-head">
        <div>
          <span className="overline">{t('nav.settings')}</span>
          <h1>{t('settings.title')}</h1>
        </div>
      </div>

      <div className="settings-list">
        <div className="setting-row">
          <span className="setting-icon"><Globe size={19} aria-hidden="true" /></span>
          <span className="setting-text"><b>{t('settings.language')}</b></span>
          <div className="lang-switch">
            {LOCALES.map((l) => (
              <button key={l.code} className={locale === l.code ? 'lang-active' : ''}
                onClick={() => setLocale(l.code)}>{l.label}</button>
            ))}
          </div>
        </div>

        <Toggle checked={darkMode} onChange={setDarkMode} label={t('settings.darkMode')} />
        <Toggle checked={largeText} onChange={setLargeText} label={t('settings.largeText')} />

        <Link className="setting-row setting-link" to="/guide">
          <span className="setting-icon"><BookOpen size={19} aria-hidden="true" /></span>
          <span className="setting-text"><b>{t('nav.guide')}</b></span>
          <ArrowLeft size={17} className="dir-flip" aria-hidden="true" />
        </Link>

        <Link className="setting-row setting-link" to="/legal/privacy">
          <span className="setting-icon"><ShieldCheck size={19} aria-hidden="true" /></span>
          <span className="setting-text"><b>{t('settings.privacy')}</b></span>
          <ArrowLeft size={17} className="dir-flip" aria-hidden="true" />
        </Link>

        <Link className="setting-row setting-link" to="/legal/terms">
          <span className="setting-icon"><Type size={19} aria-hidden="true" /></span>
          <span className="setting-text"><b>{t('settings.terms')}</b></span>
          <ArrowLeft size={17} className="dir-flip" aria-hidden="true" />
        </Link>

        {user ? (
          <>
            <Link className="setting-row setting-link" to="/dashboard">
              <span className="setting-icon"><UserRound size={19} aria-hidden="true" /></span>
              <span className="setting-text"><b>{t('settings.account')}</b><small>{user.email}</small></span>
              <ArrowLeft size={17} className="dir-flip" aria-hidden="true" />
            </Link>
            <button className="setting-row setting-link" onClick={async () => {
              await signOut();
              notify(t('auth.loggedOut'), 'success');
            }}>
              <span className="setting-icon"><LogOut size={19} aria-hidden="true" /></span>
              <span className="setting-text"><b>{t('action.logout')}</b></span>
            </button>
          </>
        ) : (
          <button className="setting-row setting-link" onClick={() => openAuth({ mode: 'login' })}>
            <span className="setting-icon"><UserRound size={19} aria-hidden="true" /></span>
            <span className="setting-text"><b>{t('action.login')}</b></span>
            <ArrowLeft size={17} className="dir-flip" aria-hidden="true" />
          </button>
        )}
      </div>

      <p className="muted small">
        {darkMode || largeText ? '' : null}
        {locale === 'fr'
          ? 'Vos préférences d’affichage sont enregistrées sur cet appareil.'
          : 'تفضيلات العرض محفوظة على هذا الجهاز.'}
      </p>
    </main>
  );
}
