import { createApp } from './app.js';
import { config } from './config.js';
import { createDatabase } from './db/database.js';
import { seedDatabase } from './db/seed.js';

const db = createDatabase(config.dbPath);
seedDatabase(db, { includeSampleCampaigns: true });

const app = createApp(db, { serveStatic: true });

const server = app.listen(config.port, () => {
  console.log(`EDMO-360 server listening on http://localhost:${config.port}`);
  console.log(`Database: ${config.dbPath}`);
  console.log(`Environment: ${config.nodeEnv}`);
  console.log(`AI Provider: ${config.aiProvider}`);
});

function shutdown() {
  console.log('Shutting down EDMO-360 server...');
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
