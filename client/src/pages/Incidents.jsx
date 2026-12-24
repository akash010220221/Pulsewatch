import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { useSearchParams } from 'react-router';
import { api } from '../api.js';
import EmptyState from '../components/EmptyState.jsx';
import IncidentTable from '../components/IncidentTable.jsx';
import QueryState from '../components/QueryState.jsx';
import { usePageTitle } from '../usePageTitle.js';

const FILTERS = [
  ['', 'All'],
  ['open', 'Open'],
  ['resolved', 'Resolved'],
];

const EMPTY_MESSAGES = {
  '': 'No incidents yet. One opens when a monitor fails 3 checks in a row.',
  open: 'No open incidents.',
  resolved: 'No resolved incidents yet.',
};

function toQuery(status, page) {
  const query = new URLSearchParams();
  if (status) query.set('status', status);
  if (page > 1) query.set('page', page);
  return query;
}

export default function Incidents() {
  usePageTitle('Incidents');
  // The filter and page are in the address, so Back and shared links work.
  const [params, setParams] = useSearchParams();
  const status = ['open', 'resolved'].includes(params.get('status')) ? params.get('status') : '';
  const page = Math.max(1, Number.parseInt(params.get('page'), 10) || 1);

  const incidents = useQuery({
    queryKey: ['incidents', { status, page }],
    queryFn: () => api.get(`/incidents?${toQuery(status, page)}`),
    placeholderData: keepPreviousData,
  });

  return (
    <>
      <h1>Incidents</h1>
      <div>
        <div className="segments" role="group" aria-label="Filter by status">
          {FILTERS.map(([value, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={status === value}
              onClick={() => setParams(toQuery(value, 1))}
            >
              {label}
            </button>
          ))}
        </div>
      </div>
      <QueryState query={incidents} height={240}>
        {(data) => {
          const pages = Math.max(1, Math.ceil(data.total / data.pageSize));
          return (
            <div className={`stack ${incidents.isPlaceholderData ? 'is-loading' : ''}`}>
              {data.incidents.length > 0 ? (
                <IncidentTable incidents={data.incidents} showMonitor />
              ) : (
                <EmptyState title={data.total > 0 ? 'Nothing on this page' : 'All quiet'}>
                  {data.total > 0 ? 'Go back to see newer incidents.' : EMPTY_MESSAGES[status]}
                </EmptyState>
              )}
              {(pages > 1 || page > 1) && (
                <nav className="row" aria-label="Pages">
                  <button
                    type="button"
                    disabled={page === 1}
                    // From a page past the end, goes to the last real one.
                    onClick={() => setParams(toQuery(status, Math.min(page - 1, pages)))}
                  >
                    Newer
                  </button>
                  <span>
                    Page {page} of {pages}
                  </span>
                  <button
                    type="button"
                    disabled={page >= pages}
                    onClick={() => setParams(toQuery(status, page + 1))}
                  >
                    Older
                  </button>
                </nav>
              )}
            </div>
          );
        }}
      </QueryState>
    </>
  );
}
