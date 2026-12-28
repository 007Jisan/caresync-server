/// <reference path="./types/express.d.ts" />
import { createApp } from "./app.js";
import { connectDatabase } from "./config/database.js";
import { env } from "./config/env.js";

async function bootstrap() {
  await connectDatabase();
  const app = createApp();

  app.listen(env.PORT, () => {
    console.log(`[SERVER] CareSync API listening on http://localhost:${env.PORT}`);
  });
}

bootstrap().catch((error) => {
  console.error("[FATAL] Failed to start CareSync server:", error);
  process.exit(1);
});
