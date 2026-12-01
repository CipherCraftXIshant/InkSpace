import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { config } from './config/env.js';
import { AppError } from './utils/errors.js';
import { createAuthRoutes } from './routes/authRoutes.js';
import postRoutes from './routes/postRoutes.js';
import { notFound, errorHandler } from './middleware/errorHandler.js';
import { validateOrigin } from './middleware/validateOrigin.js';

export function createApp(options = {}) {
  const app = express();

  app.disable('x-powered-by');
  app.use(helmet());
  app.use(cors({
    origin(origin, callback) {
      if (!origin || config.frontendOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
  }));
  app.use(validateOrigin);
  app.use(cookieParser());
  app.use(express.json({ limit: '1mb' }));

  app.get('/', (request, response) => response.json({
    success: true,
    message: 'InkSpace Express API is running!',
    endpoints: {
      health: '/api/health',
      posts: '/api/posts',
      singlePost: '/api/posts/:slug',
    },
    clientUrl: config.frontendOrigins[0],
    timestamp: new Date().toISOString(),
  }));

  app.get('/api/health', (request, response) => {
    const databaseConnected = mongoose.connection.readyState === 1;
    response.status(databaseConnected ? 200 : 503).json({
      success: databaseConnected,
      status: databaseConnected ? 'ok' : 'unavailable',
      message: databaseConnected ? 'InkSpace backend is running' : 'Database is unavailable',
      timestamp: new Date().toISOString(),
      uptime: Math.floor(process.uptime()),
      environment: config.nodeEnv,
    });
  });

  app.use('/api/auth', createAuthRoutes(options.verifyGoogleToken));
  app.use('/api/posts', postRoutes);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
