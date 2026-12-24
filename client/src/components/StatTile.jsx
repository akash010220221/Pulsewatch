export default function StatTile({ label, value, note }) {
  return (
    <div className="stat">
      <dt>{label}</dt>
      <dd className="stat-value">{value}</dd>
      {note && <dd className="muted">{note}</dd>}
    </div>
  );
}
