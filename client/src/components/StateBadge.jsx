// Every state has an icon and a word, so color is never the only signal.
const STATES = {
  // Monitors
  up: { icon: '✓', label: 'Up', tone: 'good' },
  failing: { icon: '!', label: 'Failing', tone: 'warning' },
  down: { icon: '✕', label: 'Down', tone: 'critical' },
  pending: { icon: '…', label: 'Pending', tone: 'neutral' },
  paused: { icon: '–', label: 'Paused', tone: 'neutral' },
  // Incidents
  open: { icon: '!', label: 'Open', tone: 'critical' },
  acknowledged: { icon: '!', label: 'Acknowledged', tone: 'warning' },
  resolved: { icon: '✓', label: 'Resolved', tone: 'good' },
};

export default function StateBadge({ state }) {
  const { icon, label, tone } = STATES[state];
  return (
    <span className="badge">
      <span className={`badge-icon ${tone}`} aria-hidden="true">
        {icon}
      </span>
      {label}
    </span>
  );
}
