import "dotenv/config";
import { createApp } from "./app.js";
import { connectDb, disconnectDb } from "./config/db.js";
import { seedDatabase } from "./utils/seedData.js";

const PORT = Number(process.env.ALWAYSDATA_HTTPD_PORT || process.env.PORT) || 5000;
const HOST = process.env.ALWAYSDATA_HTTPD_IP || undefined;

async function start() {
  const db = await connectDb();
  console.log(`Connected to MongoDB (${db.mode}): ${db.uri}`);

  // Auto-seed demo data on first start when database is empty
  const seeded = await seedDatabase({ reset: false });
  if (!seeded.skipped) {
    console.log(`Seeded ${seeded.users} users and ${seeded.tickets} tickets (password: helpdesk123).`);
  }

  const app = createApp();
  const onListen = () => {
    const hostLabel = HOST || "localhost";
    console.log(`Helpdesk API running at http://${hostLabel}:${PORT}`);
  };
  const server = HOST ? app.listen(PORT, HOST, onListen) : app.listen(PORT, onListen);

  const shutdown = async () => {
    server.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

start().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
