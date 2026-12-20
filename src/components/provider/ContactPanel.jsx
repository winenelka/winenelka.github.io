import { useState } from 'react';
import { Copy, LockKeyhole, MessageCircle, Phone, ShieldCheck } from 'lucide-react';
import { Button, Field, Notice } from '../ui/index.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useUI } from '../../context/UIContext.jsx';
import { revealContact } from '../../lib/api.js';
import { displayPhone, telHref, whatsappHref } from '../../lib/format.js';

/**
 * Revealing the number and recording the lead happen in one server call, so
 * a provider always learns about the client who asked. Clients pay nothing:
 * their demand is the thing providers subscribe for.
 */
export function ContactPanel({ provider, serviceId }) {
  const { t } = useI18n();
  const { user } = useAuth();
  const { openAuth, notify } = useUI();
  const [contact, setContact] = useState(null);
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function reveal(channel) {
    if (!user) { openAuth({ mode: 'login' }); return; }
    setBusy(true);
    try {
      const result = await revealContact({
        providerId: provider.id,
        serviceId: serviceId ?? null,
        channel,
        message: message.trim() || null,
      });
      setContact(result);
      notify(t('provider.leadSent'), 'success');
    } catch (e) {
      const code = e?.payload?.error ?? e.message;
      if (code === 'rate_limited') notify(t('error.rateLimited'), 'error');
      else if (code === 'auth_required') openAuth({ mode: 'login' });
      else notify(e?.payload?.message_ar ?? t('error.generic'), 'error');
    } finally {
      setBusy(false);
    }
  }

  if (contact) {
    const wa = whatsappHref(contact.whatsapp ?? contact.phone, t('provider.messagePlaceholder'));
    return (
      <div className="contact-panel contact-open">
        <div className="contact-number">
          <Phone size={20} aria-hidden="true" />
          <strong dir="ltr">{displayPhone(contact.phone)}</strong>
          <button
            className="iconbtn"
            onClick={() => {
              navigator.clipboard?.writeText(contact.phone);
              notify(t('action.copied'), 'success');
            }}
            aria-label={t('action.copy')}
          >
            <Copy size={16} />
          </button>
        </div>
        <div className="contact-actions">
          <Button as="a" href={telHref(contact.phone)} icon={Phone}>{t('action.call')}</Button>
          {wa ? (
            <Button as="a" href={wa} target="_blank" rel="noreferrer" variant="outline" icon={MessageCircle}>
              {t('action.whatsapp')}
            </Button>
          ) : null}
        </div>
        <Notice tone="warn" title={t('provider.safety.title')} icon={ShieldCheck}>
          {t('provider.safety.body')}
        </Notice>
      </div>
    );
  }

  return (
    <div className="contact-panel">
      <div className="contact-head">
        <LockKeyhole size={19} aria-hidden="true" />
        <div>
          <b>{t('provider.contact')}</b>
          <p>{user ? t('provider.contactIntro') : t('provider.contactLocked')}</p>
        </div>
      </div>

      <Field>
        <textarea
          rows="3"
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          placeholder={t('provider.messagePlaceholder')}
          maxLength={1000}
        />
      </Field>

      <div className="contact-actions">
        <Button loading={busy} onClick={() => reveal('call')} icon={Phone} className="full">
          {user ? t('action.call') : t('action.login')}
        </Button>
        <Button loading={busy} variant="outline" onClick={() => reveal('whatsapp')} icon={MessageCircle}>
          {t('action.whatsapp')}
        </Button>
      </div>
    </div>
  );
}
