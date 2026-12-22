/**
 * Formats a compact header date string like "Rajab 11 • 22 Dec".
 * Uses built-in Intl Islamic calendar when supported, with a clean Gregorian fallback.
 */
export function formatHeaderDate(date: Date = new Date()): string {
  const greg = formatGregorianShort(date);
  try {
    const parts = new Intl.DateTimeFormat('en-US-u-ca-islamic-umalqura', {
      month: 'short',
      day: 'numeric',
    }).formatToParts(date);
    const month = parts.find((p) => p.type === 'month')?.value;
    const day = parts.find((p) => p.type === 'day')?.value;
    if (month && day) {
      return `${month} ${day} • ${greg}`;
    }
  } catch {
    // Fallback to Gregorian-only on runtimes without islamic-umalqura data.
  }
  return greg;
}

function formatGregorianShort(date: Date): string {
  const months = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'May',
    'Jun',
    'Jul',
    'Aug',
    'Sep',
    'Oct',
    'Nov',
    'Dec',
  ];
  return `${date.getDate()} ${months[date.getMonth()]}`;
}
