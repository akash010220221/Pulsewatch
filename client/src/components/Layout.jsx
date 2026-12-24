import { useQuery } from '@tanstack/react-query';
import { Suspense, useEffect, useState } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router';
import { api } from '../api.js';
import { useLogout, useMe } from '../auth.js';
import Brand from './Brand.jsx';
import Icon from './Icon.jsx';
import Skeleton from './Skeleton.jsx';

export default function Layout() {
  const { data: user } = useMe();
  const logout = useLogout();
  const { pathname } = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  // The same key as the dashboard page, so this shares its data.
  const { data: stats } = useQuery({
    queryKey: ['dashboard'],
    queryFn: () => api.get('/dashboard'),
  });

  useEffect(() => setIsMenuOpen(false), [pathname]);

  return (
    <div className="app">
      <header className="topbar">
        <Brand to="/dashboard" />
        <button
          type="button"
          className="quiet icon-only"
          aria-label="Menu"
          aria-expanded={isMenuOpen}
          aria-controls="sidebar"
          onClick={() => setIsMenuOpen(!isMenuOpen)}
        >
          <Icon name={isMenuOpen ? 'close' : 'menu'} />
        </button>
      </header>

      <div id="sidebar" className={`sidebar ${isMenuOpen ? 'is-open' : ''}`}>
        <Brand to="/dashboard" />
        <nav aria-label="Main">
          <NavLink to="/dashboard">
            <Icon name="dashboard" /> Dashboard
          </NavLink>
          <NavLink to="/incidents">
            <Icon name="incident" /> Incidents
            {stats?.openIncidents > 0 && (
              <span className="count">
                {stats.openIncidents}
                <span className="visually-hidden"> open</span>
              </span>
            )}
          </NavLink>
          {user && (
            <NavLink to={`/status/${user.statusSlug}`}>
              <Icon name="globe" /> Status page
            </NavLink>
          )}
        </nav>
        <div className="account">
          <p className="muted small long-text">{user?.email}</p>
          <button
            type="button"
            className="quiet"
            onClick={() => logout.mutate()}
            disabled={logout.isPending}
          >
            <Icon name="logout" /> Log out
          </button>
          {logout.error && (
            <p className="error-text small" role="alert">
              Could not log out. {logout.error.message}
            </p>
          )}
        </div>
      </div>

      <main className="page">
        <Suspense fallback={<Skeleton height={400} />}>
          <Outlet />
        </Suspense>
      </main>
    </div>
  );
}
