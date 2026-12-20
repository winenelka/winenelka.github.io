/** Tunisian dinar carries 3 decimals, but prices read better without the
 *  trailing millimes unless they are actually used. */
export function formatTnd(value, locale = 'ar') {
  if (value === null || value === undefined || value === '') return null;
  const n = Number(value);
  if (!Number.isFinite(n)) return null;
  const hasMillimes = Math.round(n * 1000) % 1000 !== 0;
  const text = n.toLocaleString(locale === 'fr' ? 'fr-TN' : 'ar-TN', {
    minimumFractionDigits: hasMillimes ? 3 : 0,
    maximumFractionDigits: 3,
  });
  return locale === 'fr' ? `${text} DT` : `${text} د.ت`;
}

export function formatDate(value, locale = 'ar') {
  if (!value) return '';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleDateString(locale === 'fr' ? 'fr-TN' : 'ar-TN', {
    year: 'numeric', month: '2-digit', day: '2-digit',
  });
}

export function relativeTime(value, locale = 'ar') {
  if (!value) return '';
  const diff = Date.now() - new Date(value).getTime();
  const mins = Math.round(diff / 60000);
  const rtf = new Intl.RelativeTimeFormat(locale === 'fr' ? 'fr' : 'ar', { numeric: 'auto' });
  if (Math.abs(mins) < 60) return rtf.format(-mins, 'minute');
  const hours = Math.round(mins / 60);
  if (Math.abs(hours) < 24) return rtf.format(-hours, 'hour');
  const days = Math.round(hours / 24);
  if (Math.abs(days) < 30) return rtf.format(-days, 'day');
  return rtf.format(-Math.round(days / 30), 'month');
}

/** Tunisian mobile numbers are 8 digits, optionally prefixed +216. */
export function normalizeTunisianPhone(input) {
  const digits = String(input ?? '').replace(/[^0-9]/g, '');
  if (!digits) return null;
  const local = digits.startsWith('216') ? digits.slice(3) : digits.replace(/^0+/, '');
  if (local.length !== 8) return null;
  if (!/^[2-59]/.test(local)) return null;
  return `+216${local}`;
}

export function isValidTunisianPhone(input) {
  return normalizeTunisianPhone(input) !== null;
}

export function displayPhone(value) {
  const n = normalizeTunisianPhone(value);
  if (!n) return value ?? '';
  const l = n.slice(4);
  return `+216 ${l.slice(0, 2)} ${l.slice(2, 5)} ${l.slice(5)}`;
}

export function telHref(value) {
  return `tel:${normalizeTunisianPhone(value) ?? value}`;
}

export function whatsappHref(value, message) {
  const n = normalizeTunisianPhone(value);
  if (!n) return null;
  const q = message ? `?text=${encodeURIComponent(message)}` : '';
  return `https://wa.me/${n.replace('+', '')}${q}`;
}

export function initials(name) {
  return String(name ?? '')
    .trim().split(/\s+/).slice(0, 2)
    .map((w) => w[0] ?? '').join(' ') || '؟';
}

const AVATAR_TONES = ['mint', 'blue', 'peach', 'lilac', 'sand', 'rose'];
export function avatarTone(seed) {
  const s = String(seed ?? '');
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) % 997;
  return AVATAR_TONES[h % AVATAR_TONES.length];
}
