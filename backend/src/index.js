import express from "express";
import cors from "cors";
import morgan from "morgan";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import rolesRouter from "./routes/roles.js";
import applicantsRouter from "./routes/applicants.js";
import healthRouter from "./routes/health.js";
import aiModelsRouter from "./routes/ai/models.js";
import matchRouter from "./routes/match.js";
import matchAIRouter from "./routes/match_ai.js";
import debugRouter from "./routes/debug.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();

app.use(cors());
app.use(express.json({ limit: "2mb" }));
app.use(morgan("dev"));

// Simple file-based storage path
const dataDir = path.join(__dirname, "..", "data");
if (!fs.existsSync(dataDir)) fs.mkdirSync(dataDir, { recursive: true });

app.use((req, res, next) => {
  req.context = { dataDir };
  next();
});

app.use("/api/health", healthRouter);
app.use("/api/roles", rolesRouter);
app.use("/api/applicants", applicantsRouter);
app.use("/api/ai/models", aiModelsRouter);
app.use("/api/match", matchRouter);
app.use("/api/match/ai", matchAIRouter);
app.use("/api/debug", debugRouter);

// 404 handler
app.use((req, res) => {
  res.status(404).json({ error: "Not Found" });
});

// Error handler
app.use((err, req, res, next) => {
  console.error(err);
  res.status(err.status || 500).json({ error: err.message || "Server Error" });
});

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`API listening on http://localhost:${PORT}`);
});
