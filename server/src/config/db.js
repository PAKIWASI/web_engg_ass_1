import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import mongoose from "mongoose";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let memoryServer = null;

/**
 * Connects Mongoose to MongoDB.
 * - If `MONGODB_URI` is provided, connects directly to that MongoDB instance (e.g., Atlas).
 * - Otherwise, dynamically loads `mongodb-memory-server` for zero-install local dev/tests.
 *   When `ephemeral` is false (default), data persists in `server/data/db`.
 */
export async function connectDb({ uri = process.env.MONGODB_URI, ephemeral = false } = {}) {
  if (mongoose.connection.readyState === 1) {
    return { mode: memoryServer ? "memory" : "external", uri: mongoose.connection.host };
  }

  let targetUri = (uri || "").trim();
  let mode = "external";

  if (!targetUri) {
    mode = "memory";
    const { MongoMemoryServer } = await import("mongodb-memory-server");
    const options = {};

    if (!ephemeral) {
      const dbPath = path.resolve(__dirname, "../../data/db");
      fs.mkdirSync(dbPath, { recursive: true });
      options.instance = {
        dbPath,
        storageEngine: "wiredTiger"
      };
    }

    memoryServer = await MongoMemoryServer.create(options);
    targetUri = memoryServer.getUri("helpdesk");
  }

  await mongoose.connect(targetUri);
  return { mode, uri: targetUri };
}

export async function disconnectDb() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}
