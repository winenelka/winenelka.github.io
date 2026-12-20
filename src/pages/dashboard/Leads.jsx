import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Inbox, Lock, MessageCircle, Phone, Unlock } from 'lucide-react';
import { Button, EmptyState, Notice, Spinner } from '../../components/ui/index.jsx';
import { useI18n } from '../../i18n/index.jsx';
import { useAuth } from '../../context/AuthContext.jsx';
import { useUI } from '../../context/UIContext.jsx';
import { fetchMyLeads, setLeadStatus, unlockLead } from '../../lib/api.js';
import { displayPhone, relativeTime, telHref, whatsappHref } from '../../lib/format.js';

export default function Leads() {
  const { t, locale } = useI18n();
  const { plan, refresh } = useAuth();
  const { notify } = useUI();
  const [leads, setLeads] = useState([]);
  const [loading, setLoading] = useState(true);
  const [unlocking, setUnlocking] = useState(null);

  useEffect(() => {
    fetchMyLeads({ asProvider: true })
      .then((rows) => setLeads(rows ?? []))
      .catch(() => setLeads([]))
      .finally(() => setLoading(false));
  }, []);

  const unlimited = plan?.lead_quota === null;
  const remaining = unlimited ? null : Math.max(0, (plan?.lead_quota ?? 0) - (plan?.leads_used ?? 0));
  const exhausted = !unlimited && remaining === 0;

  async function unlock(lead) {
    setUnlocking(lead.id);
    try {
      const revealed = await unlockLead(lead.id);
      setLeads((list) => list.map((l) => (
        l.id === lead.id
          ? { ...l, contact_unlocked: true, client_phone: revealed?.client_phone ?? l.client_phone,
              message: revealed?.message ?? l.message, status: l.status === 'new' ? 'seen' : l.status }
          : l
      )));
      await refresh();
    } catch (err) {
      const msg = String(err?.message ?? '');
      notify(/QUOTA_EXCEEDED/.test(msg) ? t('leads.quotaExceeded') : t('error.generic'), 'error');
    } finally {
      setUnlocking(null);
    }
  }

  async function changeStatus(lead, status) {
    const previous = lead.status;
    setLeads((list) => list.map((l) => (l.id === lead.id ? { ...l, status } : l)));
    try {
      await setLeadStatus(lead.id, status);
    } catch {
      setLeads((list) => list.map((l) => (l.id === lead.id ? { ...l, status: previous } : l)));
      notify(t('error.generic'), 'error');
    }
  }

  if (loading) return <Spinner size={22} />;

  return (
    <>
      <div className="section-head">
        <div>
          <h2 className="section-title">{t('leads.title')}</h2>
          <p className="muted">{t('leads.sub')}</p>
        </div>
        <span className={`quota-pill ${exhausted ? 'quota-out' : ''}`}>
          {unlimited ? t('leads.quotaUnlimited') : t('leads.quotaLeft', { n: remaining, total: plan?.lead_quota ?? 0 })}
        </span>
      </div>

      {exhausted ? (
        <Notice tone="warn" title={t('leads.quotaExceeded')}>
          <div className="notice-action">
            <Link className="btn btn-primary btn-sm" to="/pricing">{t('action.upgrade')}</Link>
          </div>
        </Notice>
      ) : null}

      {!leads.length ? (
        <EmptyState icon={Inbox} title={t('leads.empty')} body={t('leads.emptySub')}
          action={<Link className="btn btn-ghost" to="/dashboard/services">{t('services.add')}</Link>} />
      ) : (
        <div className="lead-list">
          {leads.map((lead) => {
            const wa = lead.contact_unlocked ? whatsappHref(lead.client_phone) : null;
            return (
              <article key={lead.id} className={`lead-card lead-status-${lead.status}`}>
                <header>
                  <div>
                    <b>{lead.client_name ?? '—'}</b>
                    <span className="lead-channel">{t(`leads.channel.${lead.channel}`)}</span>
                  </div>
                  <div className="lead-meta">
                    <span className={`lead-badge lead-${lead.status}`}>{t(`leads.status.${lead.status}`)}</span>
                    <small>{relativeTime(lead.created_at, locale)}</small>
                  </div>
                </header>

                {lead.service_title_ar ? (
                  <p className="lead-service">
                    {locale === 'fr' ? (lead.service_title_fr || lead.service_title_ar) : lead.service_title_ar}
                  </p>
                ) : null}
                {lead.wilaya_ar ? (
                  <p className="lead-zone">{locale === 'fr' ? lead.wilaya_fr : lead.wilaya_ar}</p>
                ) : null}
                {lead.message ? <p className="lead-message">{lead.message}</p> : null}

                {lead.contact_unlocked ? (
                  <div className="lead-contact">
                    <strong dir="ltr">{displayPhone(lead.client_phone)}</strong>
                    <div className="lead-actions">
                      <Button as="a" href={telHref(lead.client_phone)} size="sm" icon={Phone}>{t('action.call')}</Button>
                      {wa ? (
                        <Button as="a" href={wa} target="_blank" rel="noreferrer" size="sm" variant="outline" icon={MessageCircle}>
                          {t('action.whatsapp')}
                        </Button>
                      ) : null}
                    </div>
                  </div>
                ) : (
                  <div className="lead-locked">
                    <span className="masked" dir="ltr"><Lock size={14} aria-hidden="true" />{lead.client_phone ?? '••• ••• ••'}</span>
                    <Button size="sm" icon={Unlock} loading={unlocking === lead.id}
                      disabled={exhausted} onClick={() => unlock(lead)}>
                      {t('leads.unlock')}
                    </Button>
                  </div>
                )}

                {lead.contact_unlocked && lead.status !== 'won' ? (
                  <footer className="lead-footer">
                    <Button size="sm" variant="ghost" onClick={() => changeStatus(lead, 'won')}>{t('leads.markWon')}</Button>
                    <Button size="sm" variant="ghost" onClick={() => changeStatus(lead, 'lost')}>{t('leads.markLost')}</Button>
                    <small className="muted">{t('leads.askReview')}</small>
                  </footer>
                ) : null}
              </article>
            );
          })}
        </div>
      )}
    </>
  );
}
