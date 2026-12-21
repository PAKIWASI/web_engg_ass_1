import "dotenv/config";
import { connectDb, disconnectDb } from "./config/db.js";
import { seedDatabase } from "./utils/seedData.js";

async function run() {
  const db = await connectDb();
  console.log(`Connected to MongoDB (${db.mode}). Resetting and seeding demo data...`);
  const result = await seedDatabase({ reset: true });
  console.log(`Database ready: ${result.users} users, ${result.tickets} tickets.`);
  console.log("Demo password for all accounts: helpdesk123");
  await disconnectDb();
}

run().catch(async (err) => {
  console.error("Seed failed:", err);
  await disconnectDb();
  process.exit(1);
});
