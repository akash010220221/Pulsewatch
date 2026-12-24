import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api.js';

// Everything except the logged-in user belongs to one account.
const accountData = { predicate: ({ queryKey }) => queryKey[0] !== 'me' };

// `data` is the logged-in user, or null when logged out.
export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async ({ client }) => {
      try {
        const { user } = await api.get('/auth/me');
        // Another tab may have logged in to a different account.
        const previous = client.getQueryData(['me']);
        if (previous && previous.id !== user.id) client.resetQueries(accountData);
        return user;
      } catch (err) {
        if (err.status === 401) return null;
        throw err;
      }
    },
    staleTime: Infinity,
    refetchInterval: false,
    refetchOnWindowFocus: 'always',
  });
}

// `action` is "login" or "signup".
export function useStartSession(action) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credentials) => api.post(`/auth/${action}`, credentials),
    onSuccess: ({ user }) => {
      // Never show one user's saved data to the next.
      queryClient.removeQueries(accountData);
      queryClient.setQueryData(['me'], user);
    },
  });
}

export function useLogout() {
  return useMutation({
    mutationFn: () => api.post('/auth/logout'),
    // A full page load clears all saved data and does not send the next user to
    // the page this one was on.
    onSuccess: () => window.location.assign('/login'),
  });
}
