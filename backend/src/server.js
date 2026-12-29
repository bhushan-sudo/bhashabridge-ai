import { env } from './config/env.js';
import { createApp } from './app.js';
import { logger } from './utils/logger.js';

const app = createApp();
const server = app.listen(env.PORT, () => {
  logger.info('BhashaBridge AI API started', {
    port: env.PORT, env: env.NODE_ENV, basePath: '/api/v1',
  });
});

server.on('error', (error) => {
  logger.error('Server failed to start', { error: error.message, code: error.code });
  process.exit(1);
});

// Graceful shutdown: stop accepting connections, let in-flight requests finish.
function shutdown(signal) {
  logger.info(`${signal} received — closing server`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 10000).unref();
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('unhandledRejection', (reason) => {
  logger.error('Unhandled promise rejection', { reason: reason?.message ?? String(reason) });
});
