// A grey block the size of the content that is loading, so the page does not jump.
export default function Skeleton({ height }) {
  return (
    <div role="status">
      <span className="visually-hidden">Loading…</span>
      <div className="skeleton" style={{ height }} />
    </div>
  );
}
