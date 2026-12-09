import express from "express";
import helmet from "helmet";
import multer from "multer";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import crypto from "node:crypto";
import { spawn } from "node:child_process";

const app = express();
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(express.json({ limit: "32kb" }));

const PORT = Number(process.env.PORT || 10000);
const TOKEN = process.env.MINTOWS_X64_WORKER_TOKEN || "";
const EXECUTION_ENABLED = process.env.MINTOWS_X64_EXECUTION_ENABLED === "true";
const MAX_BYTES = Math.min(Number(process.env.MAX_UPLOAD_BYTES || 50 * 1024 * 1024), 50 * 1024 * 1024);
const TIMEOUT_MS = Math.min(Number(process.env.EXECUTION_TIMEOUT_MS || 300000), 300000);
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_BYTES, files: 1 } });
const sessions = new Map();

function auth(req,res,next) {
  const header = req.headers.authorization || "";
  if (!TOKEN || header !== `Bearer ${TOKEN}`) return res.status(401).json({ok:false,error:"unauthorized"});
  next();
}
function inspectPE(buf) {
  if (buf.length < 64 || buf.toString("ascii",0,2) !== "MZ") return {valid:false,reason:"not_pe"};
  const pe = buf.readUInt32LE(0x3c);
  if (pe + 6 > buf.length || buf.toString("ascii",pe,pe+4) !== "PE\0\0") return {valid:false,reason:"invalid_pe"};
  const machine = buf.readUInt16LE(pe+4);
  const architectures = {0x8664:"x64",0x14c:"x86",0xaa64:"arm64"};
  return {valid:true,machine,architecture:architectures[machine] || "unknown"};
}
app.get("/api/health",(req,res)=>res.json({ok:true,service:"mintows-x64-worker",version:"0.1.0",executionEnabled:EXECUTION_ENABLED}));
app.get("/api/status",auth,(req,res)=>res.json({
  ok:true,architecture:"x64",runtime:"Wine 64-bit",
  executionEnabled:EXECUTION_ENABLED,
  activeSessions:[...sessions.values()].filter(s=>s.status==="running").length,
  maxUploadBytes:MAX_BYTES,timeoutMs:TIMEOUT_MS,
  note: EXECUTION_ENABLED ? "Execution enabled; deploy only in a dedicated isolated VM/container host." : "Worker is installed but execution is disabled."
}));
app.post("/api/sessions",auth,upload.single("file"),(req,res)=>{
  if(!req.file) return res.status(400).json({ok:false,error:"file_required"});
  const pe=inspectPE(req.file.buffer);
  if(!pe.valid || pe.architecture!=="x64") return res.status(415).json({ok:false,error:"x64_pe_required",inspection:pe});
  const id=crypto.randomUUID();
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),"mintows-x64-"));
  const file=path.join(dir,"program.exe");
  fs.writeFileSync(file,req.file.buffer,{mode:0o500});
  sessions.set(id,{id,dir,file,status:"uploaded",createdAt:Date.now(),process:null,exitCode:null});
  res.status(201).json({ok:true,sessionId:id,architecture:"x64",status:"uploaded",sha256:crypto.createHash("sha256").update(req.file.buffer).digest("hex")});
});
app.post("/api/sessions/:id/start",auth,(req,res)=>{
  const s=sessions.get(req.params.id);
  if(!s) return res.status(404).json({ok:false,error:"session_not_found"});
  if(!EXECUTION_ENABLED) return res.status(503).json({ok:false,error:"execution_disabled",reason:"Set MINTOWS_X64_EXECUTION_ENABLED=true only after deploying with host-level isolation and resource limits."});
  if(s.status!=="uploaded") return res.status(409).json({ok:false,error:"invalid_session_state"});
  // The container must be dedicated, non-root, resource-limited and isolated by its host.
  // Wine is not a security boundary. Never expose this worker to untrusted uploads without VM-level isolation.
  const child=spawn("wine64",[s.file],{cwd:s.dir,env:{...process.env,HOME:"/tmp/mintows-home"},stdio:"ignore"});
  s.process=child; s.status="running";
  s.startedAt=Date.now();
  s.timer=setTimeout(()=>{try{child.kill("SIGKILL")}catch{}},TIMEOUT_MS);
  child.on("error",()=>{s.status="failed";clearTimeout(s.timer)});
  child.on("exit",code=>{s.status="exited";s.exitCode=code;clearTimeout(s.timer);s.process=null});
  res.status(202).json({ok:true,sessionId:s.id,status:"running",display:"not_configured"});
});
app.get("/api/sessions/:id",auth,(req,res)=>{
  const s=sessions.get(req.params.id);
  if(!s) return res.status(404).json({ok:false,error:"session_not_found"});
  res.json({ok:true,sessionId:s.id,status:s.status,exitCode:s.exitCode,createdAt:s.createdAt});
});
app.post("/api/sessions/:id/stop",auth,(req,res)=>{
  const s=sessions.get(req.params.id);
  if(!s) return res.status(404).json({ok:false,error:"session_not_found"});
  if(s.process){try{s.process.kill("SIGKILL")}catch{}}
  s.status="stopped"; clearTimeout(s.timer);
  res.json({ok:true,sessionId:s.id,status:s.status});
});
app.use((err,req,res,next)=>res.status(err.status || 500).json({ok:false,error:err.code || "worker_error"}));
app.listen(PORT,"0.0.0.0",()=>console.log(`mintows x64 worker listening on ${PORT}`));
