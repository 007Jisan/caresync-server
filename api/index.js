const { createApp } = require("../dist/app.js");
const { connectDatabase } = require("../dist/config/database.js");

let appInstance = null;
let dbPromise = null;

async function getApp() {
  if (!dbPromise) {
    dbPromise = connectDatabase().catch((err) => {
      dbPromise = null;
      throw err;
    });
  }
  await dbPromise;

  if (!appInstance) {
    appInstance = createApp();
  }
  return appInstance;
}

module.exports = async function handler(req, res) {
  try {
    const app = await getApp();
    return app(req, res);
  } catch (err) {
    console.error("[VERCEL HANDLER ERROR]", err);
    return res.status(500).json({
      success: false,
      message: "Server initialization failed. Check MONGODB_URI and environment variables.",
    });
  }
};
