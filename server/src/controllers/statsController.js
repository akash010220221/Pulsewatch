import * as monitorService from '../services/monitorService.js';
import * as statsService from '../services/statsService.js';

export async function dashboard(req, res) {
  res.json(await statsService.getDashboard(req.userId));
}

export async function monitorStats(req, res) {
  const monitor = await monitorService.getMonitor(req.userId, req.params.id);
  res.json(await statsService.getMonitorStats(monitor, req.valid.query.range));
}
