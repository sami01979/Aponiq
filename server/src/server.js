import app from "./app.js";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";

const start = async () => {
  const missing = ["MONGO_URI", "JWT_SECRET", "CLIENT_URL"].filter((k) => !process.env[k]);
  if (missing.length) {
    console.error("Missing in .env: " + missing.join(", "));
    process.exit(1);
  }
  await connectDB();
  app.listen(env.port, () => console.log(`Server on port ${env.port}`));
};

start();