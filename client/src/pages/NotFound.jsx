import { Link } from 'react-router';
import Brand from '../components/Brand.jsx';
import { usePageTitle } from '../usePageTitle.js';

export default function NotFound() {
  usePageTitle('Page not found');
  return (
    <main className="page">
      <Brand />
      <h1>Page not found</h1>
      <p>
        The address may be wrong, or the page may have moved. <Link to="/">Go to PulseWatch</Link>
      </p>
    </main>
  );
}
