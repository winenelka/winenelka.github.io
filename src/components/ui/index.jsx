import { useEffect, useRef } from 'react';
import { AlertTriangle, CheckCircle2, Info, Loader2, Star, X } from 'lucide-react';
import { useI18n } from '../../i18n/index.jsx';

export function Spinner({ size = 20, label }) {
  return (
    <span className="spinner" role="status" aria-live="polite">
      <Loader2 size={size} className="spin" />
      {label ? <span>{label}</span> : null}
    </span>
  );
}

export function Button({
  as: Tag = 'button', variant = 'primary', size = 'md',
  loading = false, icon: Icon, children, className = '', ...rest
}) {
  const classes = ['btn', `btn-${variant}`, `btn-${size}`, className].filter(Boolean).join(' ');
  return (
    <Tag className={classes} disabled={loading || rest.disabled} {...rest}>
      {loading ? <Loader2 size={16} className="spin" /> : Icon ? <Icon size={16} /> : null}
      {children}
    </Tag>
  );
}

export function Field({ label, hint, error, children, className = '' }) {
  return (
    <label className={`field ${error ? 'field-error' : ''} ${className}`}>
      {label ? <span className="field-label">{label}</span> : null}
      {children}
      {error ? <span className="field-message">{error}</span> : hint ? <span className="field-hint">{hint}</span> : null}
    </label>
  );
}

export function Toggle({ checked, onChange, label, description }) {
  return (
    <button type="button" className="toggle-row" onClick={() => onChange(!checked)} aria-pressed={checked}>
      <span className="toggle-text">
        <b>{label}</b>
        {description ? <small>{description}</small> : null}
      </span>
      <span className={`toggle ${checked ? 'toggle-on' : ''}`} aria-hidden="true" />
    </button>
  );
}

export function Rating({ value = 0, count, size = 15, showEmpty = true }) {
  const { t } = useI18n();
  if (!count && !showEmpty) return null;
  if (!count) return <span className="rating rating-empty">{t('provider.noReviews')}</span>;
  return (
    <span className="rating">
      <Star size={size} fill="currentColor" aria-hidden="true" />
      {Number(value).toFixed(1)}
      <small>({count})</small>
    </span>
  );
}

export function EmptyState({ icon: Icon = Info, title, body, action }) {
  return (
    <div className="empty-state">
      <Icon size={30} aria-hidden="true" />
      <b>{title}</b>
      {body ? <p>{body}</p> : null}
      {action}
    </div>
  );
}

export function Notice({ tone = 'info', title, children, icon: Icon }) {
  const Fallback = tone === 'warn' ? AlertTriangle : tone === 'success' ? CheckCircle2 : Info;
  const Resolved = Icon ?? Fallback;
  return (
    <div className={`notice notice-${tone}`}>
      <Resolved size={19} aria-hidden="true" />
      <div>
        {title ? <b>{title}</b> : null}
        <div className="notice-body">{children}</div>
      </div>
    </div>
  );
}

export function Modal({ open, onClose, title, children, size = 'md', labelledBy }) {
  const ref = useRef(null);
  const { t } = useI18n();

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    ref.current?.focus();
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = previous;
    };
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="modal-backdrop" onClick={onClose} role="presentation">
      <section
        className={`modal modal-${size}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={labelledBy}
        tabIndex={-1}
        ref={ref}
        onClick={(e) => e.stopPropagation()}
      >
        <button className="modal-close" onClick={onClose} aria-label={t('action.close')}>
          <X size={20} />
        </button>
        {title ? <h2 className="modal-title">{title}</h2> : null}
        {children}
      </section>
    </div>
  );
}

export function SkeletonCard() {
  return (
    <div className="skeleton-card" aria-hidden="true">
      <div className="sk sk-avatar" />
      <div className="sk sk-line w60" />
      <div className="sk sk-line w40" />
      <div className="sk sk-line w80" />
    </div>
  );
}

export function SkeletonGrid({ count = 6 }) {
  return (
    <div className="people-grid">
      {Array.from({ length: count }, (_, i) => <SkeletonCard key={i} />)}
    </div>
  );
}
