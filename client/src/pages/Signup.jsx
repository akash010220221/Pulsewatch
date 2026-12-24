import { Link, useLocation } from 'react-router';
import AuthForm from '../components/AuthForm.jsx';

export default function Signup() {
  const { state } = useLocation();
  return (
    <AuthForm
      action="signup"
      title="Sign up"
      passwordProps={{ autoComplete: 'new-password', hint: 'At least 8 characters' }}
    >
      Already have an account?{' '}
      <Link to="/login" state={state}>
        Log in
      </Link>
    </AuthForm>
  );
}
