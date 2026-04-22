import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';

import { generatedRoutes } from './generated/openapi-routes.js';
import { implementedHandlers, notImplemented } from './handlers/index.js';

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

for (const route of generatedRoutes) {
  const handler = implementedHandlers[route.operationId] ?? notImplemented(route.operationId);
  app[route.method](route.expressPath, handler);
}

export default app;
