import { formatUptime } from '../format.js';

const BARS = 48;

function toTone(points) {
  if (points.length === 0) return '';
  if (points.every(({ uptime }) => uptime === 100)) return 'good';
  return points.every(({ uptime }) => uptime === 0) ? 'critical' : 'warning';
}

// Splits the period into equal parts and colours each by how its checks went.
export default function UptimeBar({ points, start, end, uptime }) {
  const size = (end - start) / BARS;
  const groups = Array.from({ length: BARS }, () => []);
  for (const point of points) {
    const index = Math.floor((Date.parse(point.time) - start) / size);
    groups[Math.min(BARS - 1, Math.max(0, index))].push(point);
  }
  return (
    <div className="uptime-bar" role="img" aria-label={`Uptime ${formatUptime(uptime)}`}>
      {groups.map((group, index) => (
        <span key={index} className={toTone(group)} />
      ))}
    </div>
  );
}
