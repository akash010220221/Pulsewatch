import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { api } from './api.js';

// `data` is the logged-in user, or null when logged out.
export function useMe() {
  return useQuery({
    queryKey: ['me'],
    queryFn: async () => {
      try {
        return (await api.get('/auth/me')).user;
      } catch (err) {
        if (err.status === 401) return null;
        throw err;
      }
    },
    staleTime: Infinity,
    refetchInterval: false,
  });
}

// `action` is "login" or "signup".
export function useStartSession(action) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (credentials) => api.post(`/auth/${action}`, credentials),
    onSuccess: ({ user }) => {
      // Never show one user's saved data to the next.
      queryClient.removeQueries({ predicate: ({ queryKey }) => queryKey[0] !== 'me' });
      queryClient.setQueryData(['me'], user);
    },
  });
}

export function useLogout() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => api.post('/auth/logout'),
    onSuccess: () => queryClient.setQueryData(['me'], null),
  });
}
