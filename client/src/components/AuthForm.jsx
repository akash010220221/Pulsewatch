import { useState } from 'react';
import { Navigate, useLocation } from 'react-router';
import { useMe, useStartSession } from '../auth.js';
import { usePageTitle } from '../usePageTitle.js';
import Brand from './Brand.jsx';
import Field from './Field.jsx';
import FormError from './FormError.jsx';

// The login and signup forms. `action` is the API route to call.
export default function AuthForm({ action, title, passwordProps, children }) {
  usePageTitle(title);
  const [showPassword, setShowPassword] = useState(false);
  const { state } = useLocation();
  const me = useMe();
  const session = useStartSession(action);
  const fields = session.error?.fields ?? {};

  // Runs after a successful login too, because that sets `me`.
  if (me.data) return <Navigate to={state?.from ?? '/dashboard'} replace />;

  function handleSubmit(event) {
    event.preventDefault();
    session.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  }

  return (
    <main className="auth-page">
      <Brand />
      <form className="card stack" onSubmit={handleSubmit} noValidate>
        <h1>{title}</h1>
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          error={fields.email}
        />
        <Field
          label="Password"
          name="password"
          type={showPassword ? 'text' : 'password'}
          error={fields.password}
          action={
            <button
              type="button"
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              onClick={() => setShowPassword(!showPassword)}
            >
              {showPassword ? 'Hide' : 'Show'}
            </button>
          }
          {...passwordProps}
        />
        <FormError error={session.error} />
        <button type="submit" className="primary" disabled={session.isPending}>
          {session.isPending ? 'Please wait…' : title}
        </button>
      </form>
      <p>{children}</p>
    </main>
  );
}
