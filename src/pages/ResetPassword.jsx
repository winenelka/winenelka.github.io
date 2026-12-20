import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Button, Field, Notice } from '../components/ui/index.jsx';
import { useI18n } from '../i18n/index.jsx';
import { useUI } from '../context/UIContext.jsx';
import { passwordIssue } from '../context/AuthContext.jsx';
import { supabase, isConfigured } from '../lib/supabase.js';
import { useSeo } from '../lib/seo.js';

/**
 * Landing page for the password-reset e-mail link.
 * Supabase (detectSessionInUrl) turns the recovery token in the URL into a
 * short-lived session; updateUser then sets the new password. Without this
 * route the reset e-mail pointed at a 404.
 */
export default function ResetPassword() {
  const { t, locale } = useI18n();
  const { notify } = useUI();
  const navigate = useNavigate();
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [hasSession, setHasSession] = useState(null);

  useSeo({ title: t('reset.title'), description: t('reset.sub'), locale, noIndex: true });

  useEffect(() => {
    if (!isConfigured) { setHasSession(false); return; }
    supabase.auth.getSession().then(({ data }) => setHasSession(Boolean(data.session)));
  }, []);

  async function submit(e) {
    e.preventDefault();
    setError(null);
    if (passwordIssue(password)) { setError(t('auth.weakPassword')); return; }
    setBusy(true);
    try {
      const { error: err } = await supabase.auth.updateUser({ password });
      if (err) throw err;
      notify(t('reset.done'), 'success');
      navigate('/');
    } catch (err) {
      setError(err.message || t('error.generic'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="subpage narrow">
      <div className="section-head">
        <div>
          <h1>{t('reset.title')}</h1>
          <p>{t('reset.sub')}</p>
        </div>
      </div>

      {hasSession === false ? (
        <Notice tone="warn" title={t('reset.title')}>
          {t('reset.invalid')}{' '}
          <Link to="/">{t('nav.home')}</Link>
        </Notice>
      ) : (
        <form className="auth-fields" onSubmit={submit}>
          <Field label={t('auth.password')} hint={t('auth.passwordHint')}>
            <input
              type="password"
              required
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </Field>
          {error ? <p className="form-error" role="alert">{error}</p> : null}
          <Button type="submit" loading={busy} className="full">
            {t('reset.button')}
          </Button>
        </form>
      )}
    </main>
  );
}
