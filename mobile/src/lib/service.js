// Service booking constants and date helpers.
export const SERVICE_TYPES = [
  { key: 'Installation', icon: 'build-outline', hint: 'Free for new purifiers' },
  { key: 'Repair', icon: 'hammer-outline', hint: 'Leaks, noise, no water' },
  { key: 'Filter Replacement', icon: 'funnel-outline', hint: 'Sediment, carbon, RO' },
  { key: 'AMC', icon: 'shield-checkmark-outline', hint: 'Annual maintenance' },
];

export const SLOTS = ['9 AM – 12 PM', '12 PM – 3 PM', '3 PM – 6 PM'];

export const SERVICE_STATUS = {
  open: { label: 'Booked', tone: 'primary' },
  assigned: { label: 'Technician assigned', tone: 'primary' },
  in_progress: { label: 'In progress', tone: 'warning' },
  resolved: { label: 'Resolved', tone: 'success' },
  closed: { label: 'Closed', tone: 'success' },
};

/** 'YYYY-MM-DD' in local time (what we store; easy to read in the admin panel). */
export const toISODate = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Next `count` days starting tomorrow (same-day visits aren't offered). */
export function nextDays(count = 14) {
  const out = [];
  const d = new Date();
  for (let i = 1; i <= count; i++) {
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + i);
    out.push({
      iso: toISODate(day),
      weekday: day.toLocaleDateString('en-IN', { weekday: 'short' }),
      day: day.getDate(),
      month: day.toLocaleDateString('en-IN', { month: 'short' }),
    });
  }
  return out;
}

/** '2026-12-04' -> 'Fri, 4 Dec' */
export function formatPreferredDate(iso) {
  if (!iso) return '';
  const [y, m, d] = iso.split('-').map(Number);
  return new Date(y, m - 1, d).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });
}
