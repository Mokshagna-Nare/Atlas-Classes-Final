const DATE_TIME = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true });

/**
 * "16 Dec 2026, 10:12 AM" in the viewer's time zone, or null when no usable date is stored.
 * A missing value turns into 1 Jan 1970 when passed to Date, so that day counts as "not set" too.
 */
export const formatDateTime = (value?: string | number | null): string | null => {
  if (value === null || value === undefined || value === '') return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || date.getTime() < 86_400_000) return null;
  return DATE_TIME.format(date).replace(/\b(am|pm)\b/i, m => m.toUpperCase());
};
