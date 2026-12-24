import { Navigate, useLocation } from 'react-router';
import { useMe, useStartSession } from '../auth.js';
import { usePageTitle } from '../usePageTitle.js';
import Field from './Field.jsx';
import FormError from './FormError.jsx';

// The login and signup forms. `action` is the API route to call.
export default function AuthForm({ action, title, passwordProps, children }) {
  usePageTitle(title);
  const { state } = useLocation();
  const me = useMe();
  const session = useStartSession(action);
  const fields = session.error?.fields ?? {};

  // Runs after a successful login too, because that sets `me`.
  if (me.data) return <Navigate to={state?.from ?? '/'} replace />;

  function handleSubmit(event) {
    event.preventDefault();
    session.mutate(Object.fromEntries(new FormData(event.currentTarget)));
  }

  return (
    <main className="auth-page">
      <p className="brand">PulseWatch</p>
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
          type="password"
          error={fields.password}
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
