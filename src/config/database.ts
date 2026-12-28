import dns from "node:dns";
import mongoose from "mongoose";
import { env } from "./env.js";

export async function connectDatabase(): Promise<void> {
  if (!env.MONGODB_URI) {
    throw new Error("MONGODB_URI is missing. Configure it in caresync-server/.env");
  }

  mongoose.set("strictQuery", true);

  try {
    await mongoose.connect(env.MONGODB_URI, {
      autoIndex: !env.isProd,
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "";
    // Windows/ISP routers sometimes refuse DNS SRV queries used by mongodb+srv://
    if (env.MONGODB_URI.startsWith("mongodb+srv://") && message.includes("querySrv")) {
      dns.setServers(["8.8.8.8", "1.1.1.1"]);
      await mongoose.connect(env.MONGODB_URI, {
        autoIndex: !env.isProd,
      });
    } else {
      throw err;
    }
  }

  console.log(`[DB] Connected to MongoDB (${mongoose.connection.name})`);
}

export async function disconnectDatabase(): Promise<void> {
  await mongoose.disconnect();
}
