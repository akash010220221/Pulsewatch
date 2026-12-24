export default function StatTile({ label, value, note }) {
  return (
    <div className="card stat">
      <dt>{label}</dt>
      <dd className="stat-value">{value}</dd>
      {note && <dd className="muted">{note}</dd>}
    </div>
  );
}
