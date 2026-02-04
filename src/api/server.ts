import Fastify from 'fastify';
import cors from '@fastify/cors';
import fastifyStatic from '@fastify/static';
import { resolve } from 'path';
import { quotesRoutes } from './routes/quotes.js';
import { healthRoutes } from './routes/health.js';
import { errorHandler, notFoundHandler } from './middleware/error-handler.js';
import { browserManager } from '../browser/index.js';
import { jobStore } from '../orchestrator/index.js';
import { getScreenshotDir } from '../browser/screenshot-capture.js';
import { logger, createChildLogger } from '../utils/logger.js';

const serverLogger = createChildLogger('server');

const PORT = parseInt(process.env.PORT || '3000', 10);
const HOST = process.env.HOST || '0.0.0.0';

/**
 * Create and configure Fastify server
 */
async function createServer() {
  const fastify = Fastify({
    logger: false, // We use our own logger
    trustProxy: true,
  });

  // Register CORS
  await fastify.register(cors, {
    origin: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Request-ID'],
  });

  // Serve screenshots statically
  await fastify.register(fastifyStatic, {
    root: resolve(getScreenshotDir()),
    prefix: '/screenshots/',
    decorateReply: false,
  });

  // Request logging
  fastify.addHook('onRequest', async (request) => {
    serverLogger.info({
      method: request.method,
      url: request.url,
      requestId: request.headers['x-request-id'],
    }, 'Incoming request');
  });

  // Response logging
  fastify.addHook('onResponse', async (request, reply) => {
    serverLogger.info({
      method: request.method,
      url: request.url,
      statusCode: reply.statusCode,
      responseTime: reply.elapsedTime,
    }, 'Request completed');
  });

  // Error handler
  fastify.setErrorHandler(errorHandler);

  // Not found handler
  fastify.setNotFoundHandler(notFoundHandler);

  // Register routes
  await fastify.register(healthRoutes);
  await fastify.register(quotesRoutes);

  return fastify;
}

/**
 * Graceful shutdown handler
 */
async function gracefulShutdown(signal: string) {
  serverLogger.info({ signal }, 'Received shutdown signal');

  // Close browser resources
  serverLogger.info('Closing browser resources...');
  await browserManager.closeAll();

  // Clean up jobs
  serverLogger.info('Cleaning up job store...');
  jobStore.cleanupOldJobs(0); // Clean all completed/failed jobs

  serverLogger.info('Shutdown complete');
  process.exit(0);
}

/**
 * Start the server
 */
async function start() {
  try {
    const server = await createServer();

    // Register shutdown handlers
    process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
    process.on('SIGINT', () => gracefulShutdown('SIGINT'));

    // Handle uncaught errors
    process.on('uncaughtException', (error) => {
      serverLogger.error({ error }, 'Uncaught exception');
      gracefulShutdown('uncaughtException');
    });

    process.on('unhandledRejection', (reason) => {
      serverLogger.error({ reason }, 'Unhandled rejection');
    });

    // Start periodic job cleanup
    setInterval(() => {
      jobStore.cleanupOldJobs(3600000); // Clean jobs older than 1 hour
    }, 300000); // Every 5 minutes

    // Start listening
    await server.listen({ port: PORT, host: HOST });

    serverLogger.info({ port: PORT, host: HOST }, 'Server started');
    console.log(`Server running at http://${HOST}:${PORT}`);
  } catch (error) {
    serverLogger.error({ error }, 'Failed to start server');
    process.exit(1);
  }
}

// Start the server
start();

export { createServer };
