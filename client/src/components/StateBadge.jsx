import Icon from './Icon.jsx';

// Every state has an icon and a word, so color is never the only signal.
const STATES = {
  // Monitors
  up: { icon: 'check', label: 'Up', tone: 'good' },
  failing: { icon: 'alert', label: 'Failing', tone: 'warning' },
  down: { icon: 'close', label: 'Down', tone: 'critical' },
  pending: { icon: 'dots', label: 'Pending', tone: 'neutral' },
  paused: { icon: 'pause', label: 'Paused', tone: 'neutral' },
  // Incidents
  open: { icon: 'alert', label: 'Open', tone: 'critical' },
  acknowledged: { icon: 'alert', label: 'Acknowledged', tone: 'warning' },
  resolved: { icon: 'check', label: 'Resolved', tone: 'good' },
};

export default function StateBadge({ state }) {
  const { icon, label, tone } = STATES[state];
  return (
    <span className={`badge ${tone}`}>
      <Icon name={icon} size={14} />
      {label}
    </span>
  );
}
