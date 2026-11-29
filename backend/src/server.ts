import { createApp } from './app';
import { getDb } from './db/database';
import { initSchema } from './db/schema';
import { seedDatabase } from './db/seed';

const PORT = Number(process.env.PORT || 4000);

async function start() {
  const db = getDb();
  await initSchema(db);
  await seedDatabase(db);

  const app = createApp();
  app.listen(PORT, () => {
    console.log(`SIM-RT Backend running at http://localhost:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start SIM-RT Backend:', err);
  process.exit(1);
});
