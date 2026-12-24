import { Suspense } from 'react';
import { Link, NavLink, Outlet } from 'react-router';
import { useLogout, useMe } from '../auth.js';

export default function Layout() {
  const { data: user } = useMe();
  const logout = useLogout();

  return (
    <>
      <header className="site-header">
        <Link to="/" className="brand">
          PulseWatch
        </Link>
        <nav aria-label="Main">
          <NavLink to="/" end>
            Dashboard
          </NavLink>
          <NavLink to="/incidents">Incidents</NavLink>
        </nav>
        <div className="account">
          <span className="muted">{user?.email}</span>
          <button type="button" onClick={() => logout.mutate()} disabled={logout.isPending}>
            Log out
          </button>
        </div>
      </header>
      <main className="page">
        {logout.error && (
          <p className="error-text" role="alert">
            Could not log out. {logout.error.message}
          </p>
        )}
        <Suspense fallback={<p className="muted">Loading…</p>}>
          <Outlet />
        </Suspense>
      </main>
    </>
  );
}
