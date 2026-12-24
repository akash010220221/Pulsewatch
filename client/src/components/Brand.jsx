import { Link } from 'react-router';
import Icon from './Icon.jsx';

export default function Brand({ to = '/' }) {
  return (
    <Link to={to} className="brand">
      <Icon name="pulse" size={22} />
      PulseWatch
    </Link>
  );
}
