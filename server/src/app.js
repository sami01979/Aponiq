import path from "path";
import { fileURLToPath } from "url";
import express from "express";
import compression from "compression";
import cors from "cors";
import helmet from "helmet";
import morgan from "morgan";
import cookieParser from "cookie-parser";
import { env } from "./config/env.js";
import { notFound, errorHandler } from "./middleware/error.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import authRoutes from "./routes/auth.routes.js";
import userRoutes from "./routes/user.routes.js";
import studentRoutes from "./routes/student.routes.js";
import batchRoutes from "./routes/batch.routes.js";
import attendanceRoutes from "./routes/attendance.routes.js";
import teacherAttendanceRoutes from "./routes/teacherAttendance.routes.js";
import feeRoutes from "./routes/fee.routes.js";
import paymentRoutes from "./routes/payment.routes.js";
import centerPaymentRoutes from "./routes/centerPayment.routes.js";
import announcementRoutes from "./routes/announcement.routes.js";
import messageRoutes from "./routes/message.routes.js";
import examRoutes from "./routes/exam.routes.js";
import superadminRoutes from "./routes/superadmin.routes.js";
import dashboardRoutes from "./routes/dashboard.routes.js";
import centerRoutes from "./routes/center.routes.js";
import reportRoutes from "./routes/report.routes.js";
import expenseRoutes from "./routes/expense.routes.js";
import backupRoutes from "./routes/backup.routes.js";
import { clearAdminDashboardCache } from "./controllers/dashboard.controller.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const app = express();

// Behind Render's proxy, so rate limits and secure cookies see the real client
if (env.nodeEnv === "production") app.set("trust proxy", 1);

app.use(helmet());
app.use(compression());
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(express.json({ limit: "10mb" })); // backups can be large
app.use(cookieParser());
if (env.nodeEnv === "development") app.use(morgan("dev"));

app.get("/api/health", (req, res) => {
  res.json({ success: true, message: "Pathoniq API running" });
});

app.use("/api", apiLimiter);

// Any successful change clears the cached admin home data, so new payments and approvals show at once
app.use("/api", (req, res, next) => {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.on("finish", () => {
      if (res.statusCode < 400) clearAdminDashboardCache();
    });
  }
  next();
});

app.use("/api/auth", authRoutes);
app.use("/api/users", userRoutes);
app.use("/api/students", studentRoutes);
app.use("/api/batches", batchRoutes);
app.use("/api/attendance", attendanceRoutes);
app.use("/api/teacher-attendance", teacherAttendanceRoutes);
app.use("/api/fees", feeRoutes);
app.use("/api/payments", paymentRoutes);
app.use("/api/center-payments", centerPaymentRoutes);
app.use("/api/announcements", announcementRoutes);
app.use("/api/messages", messageRoutes);
app.use("/api/exams", examRoutes);
app.use("/api/superadmin", superadminRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api/center", centerRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/expenses", expenseRoutes);
app.use("/api/backup", backupRoutes);

// In production, serve the built React app (anything that isn't /api)
if (env.nodeEnv === "production") {
  const clientDist = path.resolve(__dirname, "../../client/dist");
  app.use(
    express.static(clientDist, {
      setHeaders(res, filePath) {
        // Vite puts a content hash in every file name under /assets, so these files never change
        if (filePath.includes(`${path.sep}assets${path.sep}`)) {
          res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
        } else if (/[\\/](sw\.js|registerSW\.js|manifest\.webmanifest)$/.test(filePath)) {
          // The service worker and manifest must be checked on every visit
          res.setHeader("Cache-Control", "no-cache");
        }
      },
    })
  );
  app.get(/^\/(?!api).*/, (req, res) => res.sendFile(path.join(clientDist, "index.html")));
}

app.use(notFound);
app.use(errorHandler);

export default app;