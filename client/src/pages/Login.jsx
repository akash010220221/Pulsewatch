import { Link, useLocation } from 'react-router';
import AuthForm from '../components/AuthForm.jsx';

export default function Login() {
  const { state } = useLocation();
  return (
    <AuthForm action="login" title="Log in" passwordProps={{ autoComplete: 'current-password' }}>
      New here?{' '}
      <Link to="/signup" state={state}>
        Create an account
      </Link>
    </AuthForm>
  );
}
