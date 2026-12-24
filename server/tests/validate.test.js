import express from 'express';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { errorHandler } from '../src/middleware/errorHandler.js';
import { validate } from '../src/middleware/validate.js';

const app = express();
app.use(express.json());
app.post(
  '/',
  validate({
    body: z.object({ name: z.string().trim().min(1) }),
    query: z.object({ page: z.coerce.number().default(1) }),
  }),
  (req, res) => res.json(req.valid),
);
app.use(errorHandler);

describe('validate', () => {
  it('passes on parsed values and drops unknown fields', async () => {
    const res = await request(app).post('/?page=2').send({ name: ' a ', extra: true });
    expect(res.body).toEqual({ body: { name: 'a' }, query: { page: 2 } });
  });

  it('returns 400 naming each invalid field', async () => {
    const res = await request(app).post('/?page=x').send({ name: { $ne: null } });
    expect(res.status).toBe(400);
    expect(res.body.error).toBe('Validation failed');
    expect(Object.keys(res.body.fields).sort()).toEqual(['name', 'page']);
  });

  it('returns 400 when the body is missing', async () => {
    const res = await request(app).post('/');
    expect(res.status).toBe(400);
    expect(res.body.fields).toHaveProperty('name');
  });
});
