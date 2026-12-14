// src/app.js
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const env = require('./config/env');
const { pingDatabase } = require('./config/db');
const routes = require('./routes');
const ApiError = require('./utils/ApiError');
const responseEnvelope = require('./middleware/responseEnvelope');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const app = express();

app.disable('x-powered-by');
if (env.IS_PRODUCTION) app.set('trust proxy', 1);

app.use(helmet());
app.use(
  cors({
    origin(origin, callback) {
      // Allow same-origin/server-to-server requests that send no Origin header.
      if (!origin || env.CORS_ORIGINS.includes(origin)) return callback(null, true);
      return callback(ApiError.forbidden(`Origin ${origin} is not allowed.`, 'CORS_ORIGIN_DENIED'));
    },
    methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
    maxAge: 600,
  }),
);
app.use(express.json({ limit: '100kb' }));
app.use(responseEnvelope);

app.get('/api/health', async (req, res) => {
  try {
    const { latencyMs } = await pingDatabase();
    res.set('Cache-Control', 'no-store');
    res.json({
      status: 'ok',
      service: 'raahnuma-api',
      timestamp: new Date().toISOString(),
      database: { status: 'up', latencyMs },
    });
  } catch (error) {
    // Log the driver error server-side; the client gets no host/credential detail.
    console.error('[health] database check failed:', error.code || error.message);
    res.set('Cache-Control', 'no-store');
    res.status(503).json({
      success: false,
      message: 'Database is unavailable.',
      error: {
        code: 'DATABASE_UNAVAILABLE',
        message: 'The database health check failed. Try again shortly.',
      },
    });
  }
});

app.get('/', (req, res) => {
  res.json({ name: 'Raah-E-Youth Portal API', version: '1.0.0', health: '/api/health' });
});

app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
