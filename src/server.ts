import app from './app';
import { config } from './config/env';
import { testConnection, closePool } from './database/connection';
import { logger } from './utils/logger';
import fs from 'fs';
import path from 'path';

const PORT = config.server.port;

// Create logs directory if it doesn't exist
const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
  logger.info('Created logs directory', { path: logsDir });
}

// Test database connection before starting server
testConnection().then((connected) => {
  if (!connected && config.server.nodeEnv === 'production') {
    logger.error('Failed to connect to database. Exiting...');
    process.exit(1);
  }
});

const server = app.listen(PORT, () => {
  logger.info('Server started successfully', {
    port: PORT,
    environment: config.server.nodeEnv,
    healthCheck: `http://localhost:${PORT}/health`,
    pubSubTopic: process.env.GMAIL_PUBSUB_TOPIC || 'Not configured',
  });

  logger.info('Gmail Push Notifications via Pub/Sub are ready', {
    webhookEndpoint: `http://localhost:${PORT}/webhook/gmail`,
    setupEndpoint: `http://localhost:${PORT}/webhook/setup`,
  });
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  server.close(async () => {
    logger.info('HTTP server closed');
    await closePool();
    logger.info('Database connections closed');
    process.exit(0);
  });
});

process.on('SIGINT', () => {
  logger.info('SIGINT signal received: closing HTTP server');
  server.close(async () => {
    logger.info('HTTP server closed');
    await closePool();
    logger.info('Database connections closed');
    process.exit(0);
  });
});

// Handle uncaught exceptions
process.on('uncaughtException', (error: Error) => {
  logger.error('Uncaught exception', {
    error: error.message,
    stack: error.stack,
  });
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason: any) => {
  logger.error('Unhandled promise rejection', {
    reason: reason?.message || reason,
    stack: reason?.stack,
  });
  process.exit(1);
});

export default server;
