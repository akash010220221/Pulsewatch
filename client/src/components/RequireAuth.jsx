import { Navigate, Outlet, useLocation } from 'react-router';
import { useMe } from '../auth.js';
import QueryState from './QueryState.jsx';

// Shows the nested routes to logged-in users and sends everyone else to log in.
export default function RequireAuth() {
  const location = useLocation();
  const me = useMe();
  return (
    <QueryState query={me}>
      {(user) =>
        user ? <Outlet /> : <Navigate to="/login" replace state={{ from: location }} />
      }
    </QueryState>
  );
}
