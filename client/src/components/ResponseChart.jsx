import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatDateTime, formatResponseTime, formatUptime } from '../format.js';

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

// `point` matches the size of the points the API returns for each range.
const RANGES = {
  '24h': { length: DAY, point: 5 * MINUTE, tickHours: 4 },
  '7d': { length: 7 * DAY, point: HOUR, tickHours: 24 },
  '30d': { length: 30 * DAY, point: 6 * HOUR, tickHours: 5 * 24 },
};

const hourLabel = new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
const dayLabel = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'short' });

// Adds an empty entry wherever points are missing, so the line breaks instead of
// suggesting data that was never recorded.
function toChartData(points, pointSize) {
  const data = [];
  for (const { time, averageResponseMs, uptime } of points) {
    const at = Date.parse(time);
    const previous = data.at(-1);
    if (previous && at - previous.at > pointSize) {
      data.push({ at: previous.at + pointSize, averageResponseMs: null });
    }
    data.push({ at, averageResponseMs, uptime });
  }
  return data;
}

// Round local times, such as midnight, rather than evenly divided timestamps.
function timeTicks(start, end, stepHours) {
  const ticks = [];
  const tick = new Date(start);
  tick.setHours(0, 0, 0, 0);
  while (tick <= end) {
    if (tick >= start) ticks.push(tick.getTime());
    tick.setHours(tick.getHours() + stepHours);
  }
  return ticks;
}

function ChartTooltip({ active, payload }) {
  const point = payload?.[0]?.payload;
  // The entries added for gaps have no uptime.
  if (!active || point?.uptime === undefined) return null;
  return (
    <div className="chart-tooltip">
      <strong>{formatResponseTime(point.averageResponseMs)}</strong>
      <span>Uptime {formatUptime(point.uptime)}</span>
      <span className="muted">{formatDateTime(point.at)}</span>
    </div>
  );
}

// Where every check failed there is a tooltip, but no value to put a dot on.
function hoveredPoint({ cx, cy }) {
  if (!Number.isFinite(cy)) return null;
  return (
    <circle cx={cx} cy={cy} r={4} fill="var(--series)" stroke="var(--surface)" strokeWidth={2} />
  );
}

// `end` is when the stats were loaded, as a timestamp.
export default function ResponseChart({ range, points, end }) {
  const { length, point, tickHours } = RANGES[range];
  const start = end - length;
  const data = toChartData(points, point);

  // A point with no neighbours has no line, so it gets a dot to stay visible.
  function lonePoint({ cx, cy, index }) {
    const hasValue = (entry) => entry != null && entry.averageResponseMs !== null;
    const isAlone =
      hasValue(data[index]) && !hasValue(data[index - 1]) && !hasValue(data[index + 1]);
    return isAlone ? <circle cx={cx} cy={cy} r={4} fill="var(--series)" /> : null;
  }

  return (
    <>
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={data} margin={{ top: 8, right: 16, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--grid)" />
          <XAxis
            dataKey="at"
            type="number"
            domain={[start, end]}
            allowDataOverflow
            ticks={timeTicks(start, end, tickHours)}
            tickFormatter={(at) => (range === '24h' ? hourLabel : dayLabel).format(at)}
            stroke="var(--axis)"
            tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
            tickLine={false}
          />
          <YAxis
            domain={[0, 'auto']}
            width={64}
            tickFormatter={formatResponseTime}
            axisLine={false}
            tick={{ fill: 'var(--text-muted)', fontSize: 12 }}
            tickLine={false}
          />
          {/* filterNull would hide the tooltip where every check failed. */}
          <Tooltip
            content={<ChartTooltip />}
            cursor={{ stroke: 'var(--axis)' }}
            filterNull={false}
          />
          <Line
            dataKey="averageResponseMs"
            name="Average response time"
            stroke="var(--series)"
            strokeWidth={2}
            dot={lonePoint}
            activeDot={hoveredPoint}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
      <p className="muted">Gaps are times with no successful checks.</p>
      <details>
        <summary>Show as a table</summary>
        <div className="table-scroll chart-table">
          <table>
            <thead>
              <tr>
                <th scope="col">From</th>
                <th scope="col">Average response time</th>
                <th scope="col">Uptime</th>
              </tr>
            </thead>
            <tbody>
              {points.toReversed().map(({ time, averageResponseMs, uptime }) => (
                <tr key={time}>
                  <td>{formatDateTime(time)}</td>
                  <td>{formatResponseTime(averageResponseMs)}</td>
                  <td>{formatUptime(uptime)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </>
  );
}
