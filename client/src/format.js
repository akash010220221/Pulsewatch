// The API sends null when there is no data, which is different from zero.
const NO_DATA = 'No data';

const SHORT = { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' };
const thisYear = new Intl.DateTimeFormat(undefined, SHORT);
const otherYear = new Intl.DateTimeFormat(undefined, { ...SHORT, year: 'numeric' });

// Leaves out the year when it is the current one, to keep tables narrow.
export function formatDateTime(value) {
  const date = new Date(value);
  const isThisYear = date.getFullYear() === new Date().getFullYear();
  return (isThisYear ? thisYear : otherYear).format(date);
}

export const formatUptime = (percent) => (percent === null ? NO_DATA : `${percent}%`);

export function formatResponseTime(ms) {
  if (ms === null) return NO_DATA;
  return ms < 1000 ? `${ms} ms` : `${(ms / 1000).toFixed(1)} s`;
}

// For example "45s", "12m" or "3h 5m".
export function formatDuration(ms) {
  if (ms === null) return NO_DATA;
  const seconds = Math.round(ms / 1000);
  if (seconds < 60) return `${seconds}s`;
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return minutes % 60 ? `${hours}h ${minutes % 60}m` : `${hours}h`;
  const days = Math.floor(hours / 24);
  return hours % 24 ? `${days}d ${hours % 24}h` : `${days}d`;
}
