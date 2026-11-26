// Pure helpers (unit-tested in src/lib/format.test.ts).

/** Indian grouping: 12345600 paise -> "₹1,23,456"; paise shown only when non-zero. */
export function rupees(paise: number | null | undefined): string {
  if (paise === null || paise === undefined) return '—';
  const neg = paise < 0;
  const abs = Math.abs(Math.round(paise));
  const r = Math.floor(abs / 100);
  const p = abs % 100;
  const s = String(r);
  let out = s;
  if (s.length > 3) {
    let head = s.slice(0, -3);
    const tail = s.slice(-3);
    const groups: string[] = [];
    while (head.length > 2) {
      groups.unshift(head.slice(-2));
      head = head.slice(0, -2);
    }
    if (head) groups.unshift(head);
    out = `${groups.join(',')},${tail}`;
  }
  return `${neg ? '-' : ''}₹${out}${p ? `.${String(p).padStart(2, '0')}` : ''}`;
}

/** "450" or "450.5" rupees typed by a user -> integer paise, or null if invalid. */
export function parseRupees(input: string): number | null {
  const clean = input.replace(/[,₹\s]/g, '');
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(clean)) return null;
  return Math.round(parseFloat(clean) * 100);
}

export function normalizeReg(raw: string): string {
  return raw.replace(/[^A-Za-z0-9]/g, '').toUpperCase();
}

const REG_STD = /^[A-Z]{2}\d{1,2}[A-Z]{0,3}\d{1,4}$/;
const REG_BH = /^\d{2}BH\d{4}[A-Z]{1,2}$/;

export function regLooksValid(reg: string): boolean {
  return REG_STD.test(reg) || REG_BH.test(reg);
}

/** AP39AB1234 -> "AP 39 AB 1234". Works on partial input while typing. */
export function formatReg(raw: string): string {
  const reg = normalizeReg(raw);
  const bh = reg.match(/^(\d{2})(BH)(\d{0,4})([A-Z]{0,2})$/);
  if (bh) return [bh[1], bh[2], bh[3], bh[4]].filter(Boolean).join(' ');
  const m = reg.match(/^([A-Z]{0,2})(\d{0,2})([A-Z]{0,3})(\d{0,4})$/);
  if (m) return [m[1], m[2], m[3], m[4]].filter(Boolean).join(' ');
  return reg;
}

/** Validate a 10-digit Indian mobile; returns error message or null. */
export function phoneError(raw: string): string | null {
  const d = raw.replace(/\D/g, '').replace(/^91(?=\d{10}$)/, '');
  return /^[6-9]\d{9}$/.test(d) ? null : 'Enter a 10-digit mobile number';
}

export function formatPhone(e164: string | null | undefined): string {
  if (!e164) return '';
  const d = e164.replace(/^\+91/, '');
  return d.length === 10 ? `${d.slice(0, 5)} ${d.slice(5)}` : e164;
}

export function relativeDay(iso: string | null | undefined, now = new Date()): string {
  if (!iso) return '';
  const d = new Date(iso);
  const time = d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' });
  const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((startOf(now) - startOf(d)) / 86400000);
  if (diff === 0) return `Today ${time}`;
  if (diff === 1) return `Yesterday ${time}`;
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export const STATUS_LABEL: Record<string, string> = {
  draft: 'Draft',
  open: 'Waiting',
  in_progress: 'Working',
  ready: 'Ready',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};

/** The one primary action the job screen offers for each status (design/SCREENS.md §7). */
export function nextAction(status: string): { to: string; label: string } | null {
  switch (status) {
    case 'open':
      return { to: 'in_progress', label: 'Start work' };
    case 'in_progress':
      return { to: 'ready', label: 'Mark ready' };
    default:
      return null;
  }
}

export function whatsappUrl(phoneE164: string | null | undefined, text: string): string {
  const num = (phoneE164 ?? '').replace(/\D/g, '');
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}
