import express from "express";
import helmet from "helmet";
import crypto from "node:crypto";

const app=express();
app.disable("x-powered-by");
app.use(helmet({contentSecurityPolicy:false}));
app.use(express.json({limit:"32kb"}));
app.use(express.static("public"));
const PORT=process.env.PORT||3000;
const API_TOKEN=process.env.MINTOWS_RUNTIME_TOKEN||"";
const MAX_BYTES=Number(process.env.MAX_EXE_BYTES||50*1024*1024);

function auth(req,res,next){
  if(!API_TOKEN) return res.status(503).json({ok:false,error:"MINTOWS_RUNTIME_TOKEN is not configured"});
  const supplied=(req.get("authorization")||"").replace(/^Bearer\s+/i,"");
  const a=Buffer.from(supplied),b=Buffer.from(API_TOKEN);
  if(a.length!==b.length||!crypto.timingSafeEqual(a,b)) return res.status(401).json({ok:false,error:"Unauthorized"});
  next();
}
function inspectPE(buf){
  if(buf.length<64||buf[0]!==0x4d||buf[1]!==0x5a) return {valid:false,architecture:"unknown",reason:"Not a valid MZ executable"};
  const pe=buf.readUInt32LE(0x3c);
  if(pe+6>buf.length||buf.readUInt32LE(pe)!==0x00004550) return {valid:false,architecture:"unknown",reason:"PE signature not found"};
  const machine=buf.readUInt16LE(pe+4);
  const arch=({0x014c:"x86",0x8664:"x64",0xaa64:"arm64"})[machine]||"unknown";
  return {valid:true,architecture:arch,machine:"0x"+machine.toString(16).padStart(4,"0")};
}
app.get("/api/health",(req,res)=>res.json({
  ok:true,service:"mintows-hybrid-runtime-gateway",version:"0.1.0",
  mode:"inspection-only",executionEnabled:false,
  limits:{maxUploadBytes:MAX_BYTES,storage:"ephemeral"}
}));
app.post("/api/inspect",auth,express.raw({type:"application/octet-stream",limit:MAX_BYTES}), (req,res)=>{
  if(!Buffer.isBuffer(req.body)||!req.body.length) return res.status(400).json({ok:false,error:"Send the EXE as application/octet-stream"});
  const result=inspectPE(req.body);
  res.json({ok:true,...result,bytes:req.body.length,sha256:crypto.createHash("sha256").update(req.body).digest("hex"),
    next:result.architecture==="x64"?"x64 runtime required":result.architecture==="x86"?"local 32-bit runtime may be used":"manual compatibility check required"});
});
app.post("/api/launch",auth,(req,res)=>res.status(501).json({
  ok:false,code:"REMOTE_EXECUTION_NOT_ENABLED",
  message:"Remote EXE execution is intentionally disabled in this free-tier prototype. A strongly isolated per-session VM/container and streamed desktop are required before enabling execution."
}));
app.get("/api/runtime-info",(req,res)=>res.json({
  local:{x86:"supported by existing mintows embedded runtime (subject to app compatibility)",x64:"depends on local runtime build"},
  cloud:{x86:"planned",x64:"planned",arm64:"not promised"},
  note:"This gateway currently inspects PE architecture only; it does not execute uploaded programs."
}));
app.listen(PORT,"0.0.0.0",()=>console.log(`mintows runtime gateway listening on ${PORT}`));
