// server.js
import express from "express";
import fs from "fs/promises";
import path from "path";
import crypto from "crypto";
import { fileURLToPath } from 'url';

// Resolve __dirname for ES modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
// project root is one level above backend folder
const PROJECT_ROOT = path.join(__dirname, '..');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Simple request logger for debugging
app.use((req, res, next) => {
  console.log(`${req.method} ${req.url} headers:`, req.headers['content-type'] || '<no-ct>');
  next();
});

// Allow CORS (helpful during debugging with different hosts)
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  if (req.method === 'OPTIONS') return res.sendStatus(204);
  next();
});

// Serve static frontend file
app.get("/location/:token", async (req, res) => {
  const token = req.params.token;
  // Optionally validate token here (e.g., check DB or expiration)
  // Read the project's root `index.html` and inject the token placeholder
  const indexHtml = await fs.readFile(path.join(PROJECT_ROOT, "index.html"), "utf8");
  // Replace placeholder with token to embed in the served page
  return res.send(indexHtml.replace(/__TOKEN__/g, token));
});

// Also serve the page at root (no token)
app.get('/', async (req, res) => {
  const indexHtml = await fs.readFile(path.join(PROJECT_ROOT, 'index.html'), 'utf8');
  // leave the placeholder intact so client-side fallback treats token as missing
  return res.send(indexHtml);
});

// Endpoint to receive location (called from browser)
app.post("/save-location", async (req, res) => {
  try {
    const { token, lat, lon, accuracy, timestamp } = req.body;
    console.log('/save-location called with:', { token, lat, lon, accuracy, timestamp });
    // token can be null (client may not have been served a token). Validate coordinates only.
    if (typeof lat !== "number" || typeof lon !== "number") {
      return res.status(400).json({ ok: false, error: "invalid payload: lat/lon required" });
    }

    // Example: append to a file (for demo). In production, use a DB with encryption.
    const record = {
      id: crypto.randomUUID(),
      token,
      lat,
      lon,
      accuracy: accuracy ?? null,
      receivedAt: new Date().toISOString(),
      timestamp: timestamp ?? null
    };

  // Ensure folder exists (store data in project root)
  await fs.mkdir(path.join(PROJECT_ROOT, "data"), { recursive: true });
  await fs.appendFile(path.join(PROJECT_ROOT, "data", "locations.log"), JSON.stringify(record) + "\n");
  console.log('saved-location:', record.id, 'token=', record.token);

    // Respond OK
    res.json({ ok: true });
  } catch (err) {
    console.error("save-location error:", err);
    res.status(500).json({ ok: false, error: "server error" });
  }
});

// Health check
app.get("/health", (req, res) => res.send("ok"));

app.listen(PORT, () => {
  console.log(`Server listening on port ${PORT}`);
});
