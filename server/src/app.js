import cookieParser from 'cookie-parser';
import express from 'express';
import helmet from 'helmet';
import { errorHandler, notFound } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.js';
import dashboardRoutes from './routes/dashboard.js';
import healthRoutes from './routes/health.js';
import incidentRoutes from './routes/incidents.js';
import monitorRoutes from './routes/monitors.js';
import publicStatusRoutes from './routes/publicStatus.js';

const app = express();

// nginx is the only proxy. Rate limits need the real client address from it.
app.set('trust proxy', 1);

app.use(helmet());
app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/monitors', monitorRoutes);
app.use('/api/incidents', incidentRoutes);
app.use('/api/dashboard', dashboardRoutes);
app.use('/api/status', publicStatusRoutes);

app.use(notFound);
app.use(errorHandler);

export default app;
