import { getPublicStatus } from '../services/publicStatusService.js';

export async function read(req, res) {
  res.json(await getPublicStatus(req.params.slug));
}
