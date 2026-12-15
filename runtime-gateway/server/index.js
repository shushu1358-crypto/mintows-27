import express from "express";
import helmet from "helmet";
import crypto from "node:crypto";

const app = express();
app.disable("x-powered-by");
// Allow iframe embedding. CSP frame-ancestors controls who may embed this app.
app.use(helmet({
  contentSecurityPolicy: false,
  xFrameOptions: false,
  // Do not emit CORP: same-origin; Google Sites embeds this page cross-origin.
  crossOriginResourcePolicy: { policy: "cross-origin" }
}));
app.use((req, res, next) => {
  const ancestors = process.env.MINTOWS_FRAME_ANCESTORS || "*";
  res.setHeader("Content-Security-Policy", `frame-ancestors ${ancestors}`);
  res.removeHeader("X-Frame-Options");
  next();
});
app.use(express.json({ limit: "32kb" }));
app.use(express.static("public"));

const PORT = Number(process.env.PORT || 3000);
const API_TOKEN = process.env.MINTOWS_RUNTIME_TOKEN || "";
const MAX_BYTES = Number(process.env.MAX_EXE_BYTES || 50 * 1024 * 1024);
const X64_WORKER_URL = (process.env.MINTOWS_X64_WORKER_URL || "").replace(/\/$/, "");
const SESSION_TTL_MS = Number(process.env.SESSION_TTL_MS || 15 * 60 * 1000);
const sessions = new Map();

function auth(req, res, next) {
  if (!API_TOKEN) return res.status(503).json({ ok: false, error: "MINTOWS_RUNTIME_TOKEN is not configured" });
  const supplied = (req.get("authorization") || "").replace(/^Bearer\s+/i, "");
  const a = Buffer.from(supplied);
  const b = Buffer.from(API_TOKEN);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return res.status(401).json({ ok: false, error: "Unauthorized" });
  next();
}

function inspectPE(buf) {
  if (buf.length < 64 || buf[0] !== 0x4d || buf[1] !== 0x5a) return { valid: false, architecture: "unknown", reason: "Not a valid MZ executable" };
  const pe = buf.readUInt32LE(0x3c);
  if (pe + 6 > buf.length || buf.readUInt32LE(pe) !== 0x00004550) return { valid: false, architecture: "unknown", reason: "PE signature not found" };
  const machine = buf.readUInt16LE(pe + 4);
  const architecture = ({ 0x014c: "x86", 0x8664: "x64", 0xaa64: "arm64" })[machine] || "unknown";
  return { valid: true, architecture, machine: `0x${machine.toString(16).padStart(4, "0")}` };
}

function publicSession(s) {
  return { id: s.id, status: s.status, architecture: s.architecture, fileName: s.fileName, fileSize: s.fileSize,
    createdAt: s.createdAt, expiresAt: s.expiresAt, executionEnabled: false,
    message: "Session reservation only. No program has been uploaded or executed." };
}

function pruneSessions() {
  const now = Date.now();
  for (const [id, s] of sessions) if (s.expiresAt <= now) sessions.delete(id);
}
setInterval(pruneSessions, 60_000).unref();

app.get("/api/health", (req, res) => res.json({
  ok: true, service: "mintows-hybrid-runtime-gateway", version: "0.3.0",
  mode: "hybrid-router-worker-pending", executionEnabled: false,
  limits: { maxUploadBytes: MAX_BYTES, storage: "ephemeral", sessionTtlSeconds: Math.floor(SESSION_TTL_MS / 1000) }
}));

app.post("/api/inspect", auth, express.raw({ type: "application/octet-stream", limit: MAX_BYTES }), (req, res) => {
  if (!Buffer.isBuffer(req.body) || !req.body.length) return res.status(400).json({ ok: false, error: "Send the EXE as application/octet-stream" });
  const result = inspectPE(req.body);
  res.json({ ok: true, ...result, bytes: req.body.length,
    sha256: crypto.createHash("sha256").update(req.body).digest("hex"),
    next: result.architecture === "x64" ? "cloud x64 worker is not installed" : result.architecture === "x86" ? "local 32-bit runtime may be used" : "manual compatibility check required" });
});

// This endpoint reserves metadata only. It deliberately does not accept or execute binaries.
app.post("/api/sessions", auth, (req, res) => {
  pruneSessions();
  const { architecture, fileName, fileSize, sha256 } = req.body || {};
  if (!["x86", "x64"].includes(architecture)) return res.status(400).json({ ok: false, error: "architecture must be x86 or x64" });
  if (typeof fileName !== "string" || !fileName.trim() || fileName.length > 180 || /[\\/\\0]/.test(fileName)) return res.status(400).json({ ok: false, error: "Invalid fileName" });
  if (!Number.isSafeInteger(fileSize) || fileSize < 1 || fileSize > MAX_BYTES) return res.status(400).json({ ok: false, error: `fileSize must be between 1 and ${MAX_BYTES}` });
  if (typeof sha256 !== "string" || !/^[a-f0-9]{64}$/i.test(sha256)) return res.status(400).json({ ok: false, error: "sha256 must be a 64-character hex digest" });
  const now = Date.now();
  const session = { id: crypto.randomUUID(), status: "reserved", architecture, fileName: fileName.trim(), fileSize,
    sha256: sha256.toLowerCase(), createdAt: new Date(now).toISOString(), expiresAt: now + SESSION_TTL_MS };
  sessions.set(session.id, session);
  res.status(201).json({ ok: true, session: publicSession(session), next: "worker_not_configured" });
});

app.get("/api/sessions/:id", auth, (req, res) => {
  pruneSessions();
  const session = sessions.get(req.params.id);
  if (!session) return res.status(404).json({ ok: false, error: "Session not found or expired" });
  res.json({ ok: true, session: publicSession(session) });
});

app.delete("/api/sessions/:id", auth, (req, res) => {
  const session = sessions.get(req.params.id);
  if (!session) return res.status(404).json({ ok: false, error: "Session not found or expired" });
  sessions.delete(req.params.id);
  res.json({ ok: true, stopped: true, id: req.params.id, note: "Reservation removed; no process was running." });
});

app.post("/api/launch", auth, (req, res) => res.status(501).json({
  ok: false, code: "REMOTE_EXECUTION_NOT_ENABLED",
  message: "No isolated Windows-compatible worker is installed. This gateway will not execute uploaded programs."
}));

app.get("/api/x64/status", (req, res) => res.json({
  ok: true, architecture: "x64", mode: "cloud", ready: false,
  workerConfigured: Boolean(X64_WORKER_URL), executionEnabled: false,
  reason: X64_WORKER_URL ? "worker_health_check_required" : "MINTOWS_X64_WORKER_URL_not_configured",
  note: "Gateway routing is prepared, but no isolated x64 execution worker is enabled."
}));

app.get("/api/runtime-info", (req, res) => res.json({
  local: { x86: "supported by existing mintows embedded runtime (subject to app compatibility)", x64: "depends on local runtime build" },
  cloud: { x86: "not enabled", x64: X64_WORKER_URL ? "worker endpoint configured; execution remains disabled pending isolated-worker verification" : "worker not configured", arm64: "not promised" },
  features: { peInspection: true, sessionReservation: true, sessionStatus: true, sessionCancellation: true, x64WorkerRouting: true, binaryExecution: false, desktopStreaming: false },
  note: "Hybrid routing metadata is prepared. No uploaded program is executed until a separately isolated x64 worker is deployed and verified."
}));

app.listen(PORT, "0.0.0.0", () => console.log(`mintows runtime gateway listening on ${PORT}`));
