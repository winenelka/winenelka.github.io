import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useUI } from '../context/UIContext.jsx';

export function ToastStack() {
  const { toasts, dismissToast } = useUI();
  if (!toasts.length) return null;
  return (
    <div className="toast-stack" role="region" aria-live="polite">
      {toasts.map(({ id, message, tone }) => {
        const Icon = tone === 'error' ? AlertTriangle : tone === 'success' ? CheckCircle2 : Info;
        return (
          <div key={id} className={`toast toast-${tone}`}>
            <Icon size={18} aria-hidden="true" />
            <span>{message}</span>
            <button onClick={() => dismissToast(id)} aria-label="dismiss"><X size={15} /></button>
          </div>
        );
      })}
    </div>
  );
}
