import express from "express";
import helmet from "helmet";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import os from "node:os";
import crypto from "node:crypto";
import { spawn } from "node:child_process";

const app=express(); app.disable("x-powered-by");
app.use(helmet({contentSecurityPolicy:false,crossOriginResourcePolicy:{policy:"cross-origin"}}));
app.use(express.json({limit:"32kb"}));
const PORT=Number(process.env.PORT||10000), TOKEN=process.env.MINTOWS_X64_WORKER_TOKEN||"";
const ENABLED=process.env.MINTOWS_X64_EXECUTION_ENABLED==="true";
const MAX=Math.min(Number(process.env.MAX_UPLOAD_BYTES||50*1024*1024),50*1024*1024);
const TIMEOUT=Math.min(Number(process.env.EXECUTION_TIMEOUT_MS||300000),300000);
const VNC_URL=process.env.MINTOWS_X64_DESKTOP_URL||"";
const upload=multer({storage:multer.memoryStorage(),limits:{fileSize:MAX,files:1}});
const sessions=new Map(); let active=null;
function auth(req,res,next){const h=req.get("authorization")||"";if(!TOKEN||h!==`Bearer ${TOKEN}`)return res.status(401).json({ok:false,error:"unauthorized"});next();}
function inspect(b){if(b.length<64||b.toString("ascii",0,2)!=="MZ")return {valid:false,architecture:"unknown"};const p=b.readUInt32LE(0x3c);if(p+6>b.length||b.toString("ascii",p,p+4)!=="PE\0\0")return {valid:false,architecture:"unknown"};const m=b.readUInt16LE(p+4);return {valid:true,architecture:({0x8664:"x64",0x14c:"x86",0xaa64:"arm64"})[m]||"unknown"};}
app.get("/api/health",(q,s)=>s.json({ok:true,service:"mintows-x64-desktop-worker",version:"0.2.0",architecture:"x86_64",executionEnabled:ENABLED,desktopStreaming:Boolean(VNC_URL)}));
app.get("/api/status",auth,(q,s)=>s.json({ok:true,hostArchitecture:process.arch,runtime:"Wine 64-bit",executionEnabled:ENABLED,activeSession:active,desktopStreaming:Boolean(VNC_URL),desktopUrl:VNC_URL||null,model:"single-tenant-dedicated-VM"}));
app.post("/api/sessions",auth,upload.single("file"),(q,s)=>{
 if(!q.file)return s.status(400).json({ok:false,error:"file_required"});
 const pe=inspect(q.file.buffer); if(!pe.valid||pe.architecture!=="x64")return s.status(415).json({ok:false,error:"x64_pe_required",inspection:pe});
 if(active)return s.status(409).json({ok:false,error:"single_session_limit"});
 const id=crypto.randomUUID(),dir=fs.mkdtempSync(path.join(os.tmpdir(),"mintows-x64-")),file=path.join(dir,"program.exe");
 fs.writeFileSync(file,q.file.buffer,{mode:0o500});
 const item={id,dir,file,status:"uploaded",createdAt:Date.now(),exitCode:null,proc:null,timer:null};
 sessions.set(id,item); active=id;
 s.status(201).json({ok:true,sessionId:id,architecture:"x64",status:"uploaded",sha256:crypto.createHash("sha256").update(q.file.buffer).digest("hex")});
});
app.post("/api/sessions/:id/start",auth,(q,s)=>{
 const x=sessions.get(q.params.id);if(!x)return s.status(404).json({ok:false,error:"session_not_found"});
 if(!ENABLED)return s.status(503).json({ok:false,error:"execution_disabled"});
 if(x.status!=="uploaded")return s.status(409).json({ok:false,error:"invalid_state"});
 // Intended to run inside a disposable, single-tenant x86_64 VM, never a shared web container.
 const child=spawn("timeout",[`--signal=KILL`,`${Math.floor(TIMEOUT/1000)}s`,"wine64",x.file],{
  cwd:x.dir,env:{...process.env,HOME:"/home/worker",WINEPREFIX:"/home/worker/.wine64",DISPLAY:":99"},
  stdio:"ignore"
 });
 x.proc=child;x.status="running";x.startedAt=Date.now();
 child.on("error",()=>{x.status="failed";active=null;});
 child.on("exit",code=>{x.status="exited";x.exitCode=code;active=null;x.proc=null;});
 s.status(202).json({ok:true,sessionId:x.id,status:"running",desktopUrl:VNC_URL||null,desktopStreaming:Boolean(VNC_URL)});
});
app.get("/api/sessions/:id",auth,(q,s)=>{const x=sessions.get(q.params.id);if(!x)return s.status(404).json({ok:false,error:"session_not_found"});s.json({ok:true,sessionId:x.id,status:x.status,exitCode:x.exitCode});});
app.post("/api/sessions/:id/stop",auth,(q,s)=>{const x=sessions.get(q.params.id);if(!x)return s.status(404).json({ok:false,error:"session_not_found"});if(x.proc)x.proc.kill("SIGKILL");x.status="stopped";active=null;s.json({ok:true,status:x.status});});
app.delete("/api/sessions/:id",auth,(q,s)=>{const x=sessions.get(q.params.id);if(!x)return s.status(404).json({ok:false,error:"session_not_found"});if(x.proc)x.proc.kill("SIGKILL");fs.rmSync(x.dir,{recursive:true,force:true});sessions.delete(x.id);active=null;s.json({ok:true,deleted:true});});
app.listen(PORT,"0.0.0.0",()=>console.log(`x64 worker listening on ${PORT}`));
