/// <reference path="./types/express.d.ts" />
import app from "./app.js";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";

async function bootstrap() {
  await connectDatabase();
  app.listen(env.PORT, () => {
    console.log(`[SERVER] CareSync API listening on http://localhost:${env.PORT}`);
  });
}

// Only start HTTP listener locally / on persistent hosts (Render/Railway), NOT on Vercel serverless
if (!process.env.VERCEL) {
  bootstrap().catch((error) => {
    console.error("[FATAL] Failed to start CareSync server:", error);
    process.exit(1);
  });
}

export default app;
