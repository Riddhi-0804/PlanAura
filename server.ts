import fs from 'node:fs';
import path from 'node:path';
import dotenv from 'dotenv';
import express from 'express';
import { createServer as createViteServer } from 'vite';
import { loadServerConfig } from './server/config.ts';
import { createAuthRouter } from './server/routes/authRoutes.ts';
import { createEventRouter } from './server/routes/eventRoutes.ts';

dotenv.config();

const config = loadServerConfig();
for (const warning of config.warnings) {
  console.warn(warning);
}

const app = express();
app.use(express.json({ limit: '2mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});

// Modular API routers
app.use('/api/auth', createAuthRouter());
app.use('/api/events', createEventRouter());

/**
 * Starts the HTTP server and attaches Vite dev middleware or production static assets.
 */
async function startServer() {
  if (config.nodeEnv !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: config.hmrDisabled ? false : undefined,
      },
      appType: 'spa',
    });

    if (config.hmrDisabled) {
      app.get('/@vite/client', async (_req, res, next) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed?.code) {
            next();
            return;
          }
          const patchedCode = transformed.code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR WebSocket connection disabled when DISABLE_HMR=true */',
          );
          res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.send(patchedCode);
        } catch {
          next();
        }
      });
    }

    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('/{*splat}', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(config.port, '0.0.0.0', () => {
    console.log(`PlanAura server listening on http://localhost:${config.port}`);
  });
}

startServer();
