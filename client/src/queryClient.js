import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';

// When a session ends, forgetting the user makes RequireAuth show the login page.
function handleError(err) {
  if (err.status === 401) queryClient.setQueryData(['me'], null);
}

const isClientError = (err) => err.status >= 400 && err.status < 500;

export const queryClient = new QueryClient({
  queryCache: new QueryCache({ onError: handleError }),
  mutationCache: new MutationCache({ onError: handleError }),
  defaultOptions: {
    // "always" makes requests fail with a message when offline. By default they
    // would wait silently, and a delete could run much later.
    mutations: { networkMode: 'always' },
    queries: {
      networkMode: 'always',
      refetchInterval: 30_000,
      // Asking again will not fix a 404 or a validation error.
      retry: (failures, err) => !isClientError(err) && failures < 2,
    },
  },
});
