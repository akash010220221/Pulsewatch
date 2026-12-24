import * as monitorService from '../services/monitorService.js';
import { getDailyStats } from '../services/statsService.js';

function toResponse(monitor) {
  return {
    id: monitor.id,
    name: monitor.name,
    url: monitor.url,
    isActive: monitor.isActive,
    isPublic: monitor.isPublic,
    state: monitor.state,
    lastCheckedAt: monitor.lastCheckedAt,
    lastResponseTimeMs: monitor.lastResponseTimeMs,
    lastError: monitor.lastError,
    createdAt: monitor.createdAt,
  };
}

export async function list(req, res) {
  const monitors = await monitorService.listMonitors(req.userId);
  const dailyStats = await getDailyStats(monitors);
  res.json({
    monitors: monitors.map((monitor) => ({
      ...toResponse(monitor),
      last24h: dailyStats(monitor),
    })),
  });
}

export async function create(req, res) {
  const monitor = await monitorService.createMonitor(req.userId, req.valid.body);
  res.status(201).json({ monitor: toResponse(monitor) });
}

export async function read(req, res) {
  const monitor = await monitorService.getMonitor(req.userId, req.params.id);
  res.json({ monitor: toResponse(monitor) });
}

export async function update(req, res) {
  const monitor = await monitorService.updateMonitor(req.userId, req.params.id, req.valid.body);
  res.json({ monitor: toResponse(monitor) });
}

export async function remove(req, res) {
  await monitorService.deleteMonitor(req.userId, req.params.id);
  res.status(204).end();
}
