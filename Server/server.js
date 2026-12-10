import { createApp } from './src/app.js';
import { assertRuntimeConfig, config } from './src/config/env.js';
import { connectDatabase, disconnectDatabase } from './src/config/database.js';

assertRuntimeConfig();
await connectDatabase();

const app = createApp();

const server = app.listen(config.port, () => {
  console.log(`InkSpace Express API listening on http://localhost:${config.port}`);
  console.log(`Health check: http://localhost:${config.port}/api/health`);
});

server.on('error', async (error) => {
  console.error('Backend server failed:', error.message);
  await disconnectDatabase();
  process.exitCode = 1;
});

async function handleShutdown(signal) {
  console.log(`Received ${signal}; shutting down InkSpace backend.`);
  server.close(async (error) => {
    if (error) {
      console.error('Failed to close the HTTP server cleanly:', error.message);
      process.exitCode = 1;
    }
    await disconnectDatabase();
  });
}

process.once('SIGINT', () => void handleShutdown('SIGINT'));
process.once('SIGTERM', () => void handleShutdown('SIGTERM'));
