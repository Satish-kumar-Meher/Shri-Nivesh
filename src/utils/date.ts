import { format, isValid, parse, parseISO } from 'date-fns';

/**
 * Parse AMFI / MFapi date strings ("DD-MM-YYYY", "DD-MMM-YYYY", or ISO "YYYY-MM-DD")
 * strictly without locale month/day ambiguity.
 */
export function parseNavDate(raw: string | null | undefined): Date | null {
  if (!raw || typeof raw !== 'string') return null;
  const trimmed = raw.trim();

  if (/^\d{4}-\d{2}-\d{2}/.test(trimmed)) {
    const parsedIso = parseISO(trimmed.slice(0, 10));
    return isValid(parsedIso) ? parsedIso : null;
  }

  if (/^\d{2}-\d{2}-\d{4}$/.test(trimmed)) {
    const parsedDmY = parse(trimmed, 'dd-MM-yyyy', new Date());
    return isValid(parsedDmY) ? parsedDmY : null;
  }

  if (/^\d{2}-[A-Za-z]{3}-\d{4}$/.test(trimmed)) {
    const parsedText = parse(trimmed, 'dd-MMM-yyyy', new Date());
    return isValid(parsedText) ? parsedText : null;
  }

  return null;
}

export function formatDisplayDate(raw: string | Date | null | undefined): string {
  if (!raw) return 'N/A';
  const dateObj = raw instanceof Date ? raw : parseNavDate(raw);
  if (!dateObj || !isValid(dateObj)) return 'N/A';
  return format(dateObj, 'dd MMM yyyy');
}

export function toIsoDateString(date: Date): string {
  return format(date, 'yyyy-MM-dd');
}

const IST_DATE_TIME_FORMATTER = new Intl.DateTimeFormat('en-IN', {
  timeZone: 'Asia/Kolkata',
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
});

/**
 * Formats an article ISO publication timestamp in IST without ever substituting
 * fetch time when a publication date is absent or invalid.
 */
export function formatArticleDateTime(raw: string | null | undefined): string | null {
  if (!raw || typeof raw !== 'string') return null;
  const ms = Date.parse(raw);
  if (!Number.isFinite(ms)) return null;
  return `${IST_DATE_TIME_FORMATTER.format(new Date(ms))} IST`;
}
