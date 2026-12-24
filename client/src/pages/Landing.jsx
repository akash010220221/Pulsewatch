import { Link, Navigate } from 'react-router';
import { useMe } from '../auth.js';
import Brand from '../components/Brand.jsx';
import Icon from '../components/Icon.jsx';
import StateBadge from '../components/StateBadge.jsx';
import UptimeBar from '../components/UptimeBar.jsx';
import { formatUptime } from '../format.js';
import { usePageTitle } from '../usePageTitle.js';

const HOUR = 60 * 60 * 1000;
const EXAMPLE_END = 48 * HOUR;

// One point an hour. `bad` maps an hour to its uptime, and the others are 100%.
function examplePoints(bad = {}) {
  return Array.from({ length: 48 }, (_, hour) => ({
    time: new Date(hour * HOUR).toISOString(),
    uptime: bad[hour] ?? 100,
  }));
}

const EXAMPLES = [
  { name: 'Website', state: 'up', uptime: 100, points: examplePoints() },
  { name: 'Payments API', state: 'up', uptime: 97.22, points: examplePoints({ 17: 40, 18: 26.6 }) },
  { name: 'Search', state: 'down', uptime: 95.13, points: examplePoints({ 45: 66.4, 46: 0, 47: 0 }) },
];

const STEPS = [
  ['Add an address', 'Paste the URL of a website or API. There is nothing to install on it.'],
  ['We check it every minute', 'Each check records whether it answered and how long it took.'],
  ['Follow the incident', 'Three failures in a row open an incident. It closes on recovery.'],
];

const FEATURES = [
  ['incident', 'One incident per outage', 'However long it lasts, an outage is one record: opened, acknowledged and resolved.'],
  ['clock', 'Response times you can compare', 'Charts for the last 24 hours, 7 days and 30 days, with gaps shown honestly.'],
  ['globe', 'A status page to share', 'Choose which monitors appear. Visitors never see your URLs or account details.'],
  ['shield', 'Safe by design', 'Private network addresses are blocked, and each account sees only its own data.'],
];

function Preview() {
  return (
    <figure className="card preview" style={{ margin: 0 }}>
      <figcaption className="muted small">Example data</figcaption>
      <ul className="preview">
        {EXAMPLES.map(({ name, state, uptime, points }) => (
          <li key={name}>
            <div className="row spread">
              <strong>{name}</strong>
              <div className="row">
                <span className="muted small">{formatUptime(uptime)}</span>
                <StateBadge state={state} />
              </div>
            </div>
            <UptimeBar points={points} start={0} end={EXAMPLE_END} uptime={uptime} />
          </li>
        ))}
      </ul>
    </figure>
  );
}

export default function Landing() {
  usePageTitle('');
  const me = useMe();
  if (me.data) return <Navigate to="/dashboard" replace />;

  return (
    <>
      <header className="public-header">
        <Brand />
        <nav className="row" aria-label="Account">
          <Link to="/login" className="button">
            Log in
          </Link>
          <Link to="/signup" className="button primary">
            Sign up
          </Link>
        </nav>
      </header>
      <main>
        <section className="section hero">
          <div className="hero-text">
            <h1>See every outage, start to finish</h1>
            <p>
              PulseWatch checks your websites and APIs every minute, opens one incident when
              something breaks, and closes it when it recovers.
            </p>
            <Link to="/signup" className="button primary">
              Create an account
            </Link>
          </div>
          <Preview />
        </section>

        <section className="section">
          <h2>How it works</h2>
          <ol className="steps">
            {STEPS.map(([title, text]) => (
              <li key={title}>
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="section">
          <h2>What you get</h2>
          <ul className="features">
            {FEATURES.map(([icon, title, text]) => (
              <li key={title}>
                <Icon name={icon} size={24} />
                <h3>{title}</h3>
                <p>{text}</p>
              </li>
            ))}
          </ul>
        </section>
      </main>
      <footer className="public-footer row spread">
        <span>PulseWatch</span>
        <a href="https://github.com/akash010220221/Pulsewatch">Source code on GitHub</a>
      </footer>
    </>
  );
}
