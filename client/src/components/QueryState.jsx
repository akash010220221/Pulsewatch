import Skeleton from './Skeleton.jsx';

// Shows loading and error states, then calls `children` with the data.
// If a refresh fails, the last data stays visible with a warning.
// `height` is the rough height of the content, used while it loads.
export default function QueryState({ query, height = 120, children }) {
  const { data, error, isFetching, refetch } = query;

  const problem = error && (
    <div className="notice" role="alert">
      <span>{error.message}</span>
      <button type="button" onClick={() => refetch()} disabled={isFetching}>
        Try again
      </button>
    </div>
  );

  if (data === undefined) {
    return problem || <Skeleton height={height} />;
  }
  return (
    <>
      {problem}
      {children(data)}
    </>
  );
}
