'use strict';

const env = require('./src/config/env');
const { connectDB, disconnectDB } = require('./src/config/db');
const { verifyTransporter } = require('./src/config/mailer');
const { createApp } = require('./src/app');
const { startReminderWorker, stopReminderWorker } = require('./src/services/reminderWorker');

let server = null;

async function bootstrap() {
  await connectDB();
  await verifyTransporter();

  const app = createApp();
  server = app.listen(env.PORT, () => {
    console.log(
      `[server] Life Warriors corporate site listening on ${env.appOrigin} (PORT=${env.PORT}, NODE_ENV=${env.NODE_ENV})`
    );
  });

  startReminderWorker();
}

async function shutdown(signal) {
  console.log(`[server] Received ${signal}. Shutting down gracefully...`);
  stopReminderWorker();

  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDB();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

process.on('unhandledRejection', (reason) => {
  console.error('[server] Unhandled rejection:', reason);
});

bootstrap().catch((err) => {
  console.error('[server] Failed to bootstrap:', err);
  process.exit(1);
});
