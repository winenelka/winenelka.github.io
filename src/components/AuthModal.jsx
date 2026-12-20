import { useEffect, useState } from 'react';
import { ArrowLeft, Briefcase, Navigation, Search } from 'lucide-react';
import { Button, Field, Modal } from './ui/index.jsx';
import { useI18n } from '../i18n/index.jsx';
import { useAuth, passwordIssue } from '../context/AuthContext.jsx';
import { useUI } from '../context/UIContext.jsx';
import { isConfigured } from '../lib/supabase.js';

export function AuthModal() {
  const { t, locale } = useI18n();
  const { authModal, closeAuth, notify } = useUI();
  const { signIn, signUp, resetPassword } = useAuth();

  const [mode, setMode] = useState(authModal?.mode ?? 'login');
  const [role, setRole] = useState(authModal?.role ?? 'client');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const open = Boolean(authModal);

  // The modal stays mounted between opens, so re-sync the requested
  // mode/role every time it is opened (e.g. "become a provider").
  useEffect(() => {
    if (authModal) {
      setMode(authModal.mode ?? 'login');
      setRole(authModal.role ?? 'client');
      setError(null);
    }
  }, [authModal]);

  if (!open) return null;

  async function submit(e) {
    e.preventDefault();
    setError(null);
    if (!isConfigured) { setError(t('auth.launchSoon')); return; }
    if (!email.trim()) { setError(t('auth.email')); return; }

    if (mode === 'reset') {
      setBusy(true);
      try {
        await resetPassword(email);
        notify(t('auth.resetSent'), 'success');
        closeAuth();
      } catch (err) { setError(err.message || t('error.generic')); }
      finally { setBusy(false); }
      return;
    }

    if (mode === 'signup' && passwordIssue(password)) {
      setError(t('auth.weakPassword'));
      return;
    }
    if (!password) { setError(t('auth.password')); return; }

    setBusy(true);
    try {
      if (mode === 'signup') {
        const { needsEmailConfirmation } = await signUp(email, password, {
          role, displayName: name, locale,
        });
        notify(needsEmailConfirmation ? t('auth.checkEmail') : t('auth.loggedIn'), 'success');
      } else {
        await signIn(email, password);
        notify(t('auth.loggedIn'), 'success');
      }
      closeAuth();
    } catch (err) {
      setError(translateAuthError(err, t, locale));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal open={open} onClose={closeAuth} size="sm" labelledBy="auth-title">
      <div className="login-logo"><Navigation size={25} /></div>
      <h2 id="auth-title" className="auth-heading">{t('auth.title')}</h2>
      <p className="auth-sub">{t('auth.sub')}</p>

      {mode !== 'reset' ? (
        <div className="role-options">
          <button type="button" className={role === 'client' ? 'role-selected' : ''} onClick={() => setRole('client')}>
            <Search size={21} aria-hidden="true" />
            <b>{t('auth.roleClient')}</b>
            <small>{t('auth.roleClientSub')}</small>
          </button>
          <button type="button" className={role === 'provider' ? 'role-selected' : ''} onClick={() => setRole('provider')}>
            <Briefcase size={21} aria-hidden="true" />
            <b>{t('auth.roleProvider')}</b>
            <small>{t('auth.roleProviderSub')}</small>
          </button>
        </div>
      ) : null}

      <form className="auth-fields" onSubmit={submit}>
        {mode === 'signup' ? (
          <Field label={t('auth.name')}>
            <input value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
          </Field>
        ) : null}

        <Field label={t('auth.email')}>
          <input type="email" inputMode="email" autoComplete="email" required
            value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nom@example.com" />
        </Field>

        {mode !== 'reset' ? (
          <Field label={t('auth.password')} hint={mode === 'signup' ? t('auth.passwordHint') : undefined}>
            <input type="password" required
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              value={password} onChange={(e) => setPassword(e.target.value)} />
          </Field>
        ) : null}

        {error ? <p className="form-error" role="alert">{error}</p> : null}

        <Button type="submit" loading={busy} className="full">
          {mode === 'signup' ? t('action.signup') : mode === 'reset' ? t('action.send') : t('action.login')}
          <ArrowLeft size={17} className="dir-flip" aria-hidden="true" />
        </Button>
      </form>

      <div className="auth-switches">
        {mode === 'login' ? (
          <>
            <button type="button" onClick={() => setMode('signup')}>{t('auth.switchToSignup')}</button>
            <button type="button" onClick={() => setMode('reset')}>{t('auth.forgot')}</button>
          </>
        ) : (
          <button type="button" onClick={() => setMode('login')}>{t('auth.switchToLogin')}</button>
        )}
      </div>

      {mode === 'signup' ? <p className="modal-footnote">{t('auth.terms')}</p> : null}
    </Modal>
  );
}

function translateAuthError(err, t, locale) {
  const msg = String(err?.message ?? '');
  if (/Invalid login credentials/i.test(msg)) {
    return locale === 'fr' ? 'E-mail ou mot de passe incorrect' : 'البريد الإلكتروني أو كلمة المرور غير صحيحة';
  }
  if (/Email not confirmed/i.test(msg)) return t('auth.checkEmail');
  if (/rate limit|too many/i.test(msg)) return t('error.rateLimited');
  if (/Password should be/i.test(msg)) return t('auth.weakPassword');
  return msg || t('error.generic');
}
