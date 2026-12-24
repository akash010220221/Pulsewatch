// Shows loading and error states, then calls `children` with the data.
// If a refresh fails, the last data stays visible with a warning.
export default function QueryState({ query, children }) {
  const { data, error, isFetching, refetch } = query;

  const problem = error && (
    <div className="notice notice-error" role="alert">
      <span>{error.message}</span>
      <button type="button" onClick={() => refetch()} disabled={isFetching}>
        Try again
      </button>
    </div>
  );

  if (data === undefined) {
    return problem || <p className="muted" role="status">Loading…</p>;
  }
  return (
    <>
      {problem}
      {children(data)}
    </>
  );
}
