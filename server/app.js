import fs from 'node:fs';
import path from 'node:path';
import cors from 'cors';
import express from 'express';
import { config } from './config.js';
import { errorHandler } from './middleware/errorHandler.js';
import { createAssetsRouter } from './routes/assets.js';
import { createAuditRouter } from './routes/audit.js';
import { createAuthRouter } from './routes/auth.js';
import { createBriefsRouter } from './routes/briefs.js';
import { createCampaignsRouter } from './routes/campaigns.js';
import { createDashboardRouter } from './routes/dashboard.js';
import { createSettingsRouter } from './routes/settings.js';

export function createApp(db, { serveStatic = config.isProduction } = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(
    cors({
      origin: config.corsOrigin === '*' ? true : config.corsOrigin.split(',').map((o) => o.trim()),
      credentials: true,
    })
  );
  app.use(express.json({ limit: '1mb' }));

  // Health check endpoint (Render / Railway ready)
  app.get('/api/health', (req, res) => {
    try {
      db.prepare('SELECT 1 AS ok').get();
      return res.json({
        status: 'ok',
        service: 'EDMO-360 API',
        database: 'connected',
        uptime: Math.floor(process.uptime()),
        timestamp: new Date().toISOString(),
      });
    } catch (err) {
      return res.status(503).json({
        status: 'error',
        database: 'disconnected',
        message: err.message,
      });
    }
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/dashboard', createDashboardRouter(db));
  app.use('/api/briefs', createBriefsRouter(db));
  app.use('/api/campaigns', createCampaignsRouter(db));
  app.use('/api/assets', createAssetsRouter(db));
  app.use('/api/audit', createAuditRouter(db));
  app.use('/api/settings', createSettingsRouter(db));

  // Unknown API route
  app.use('/api', (req, res) => {
    res.status(404).json({
      error: 'NOT_FOUND',
      message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
    });
  });

  // Serve built React frontend in production
  if (serveStatic && fs.existsSync(config.distDir)) {
    app.use(express.static(config.distDir));
    app.get(/^(?!\/api).*/, (req, res) => {
      res.sendFile(path.join(config.distDir, 'index.html'));
    });
  }

  app.use(errorHandler);
  return app;
}
