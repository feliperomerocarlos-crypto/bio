// Recepción de avisos defensivos: la firma cubre exactamente los bytes enviados por GitHub.
import { createHmac, timingSafeEqual } from 'node:crypto';
import { transaction, fail } from '../../lib/helpdesk-store.mjs';
export const config={path:'/api/dependabot'};
const LIMIT=256*1024;
async function readPayload(request){
  if(Number(request.headers.get('content-length'))>LIMIT) fail(413,'Aviso demasiado grande.');
  const reader=request.body?.getReader();
  if(!reader) fail(400,'Falta el aviso.');
  const chunks=[];let length=0;
  try {
    for(;;){
      const {done,value}=await reader.read();
      if(done)break;
      length+=value.byteLength;
      if(length>LIMIT){await reader.cancel();fail(413,'Aviso demasiado grande.');}
      chunks.push(value);
    }
  }finally{reader.releaseLock();}
  return Buffer.concat(chunks,length);
}
async function record(repo,a) {
  const numero=a?.number,paquete=a?.dependency?.package?.name,estado=a?.state;
  const gravedad=a?.security_advisory?.severity, time=Date.parse(a?.updated_at);
  if(!Number.isSafeInteger(numero)||numero<1||numero>2147483647||typeof paquete!=='string'||!paquete.trim()||paquete.length>200||
    !['low','medium','high','critical'].includes(gravedad)||!['open','dismissed','fixed','auto_dismissed'].includes(estado)||!Number.isFinite(time)) fail(422,'Aviso incompleto.');
  await transaction(async q=>{
    await q('INSERT IGNORE INTO ayuda_alertas(repo,numero,paquete,gravedad,estado_github,actualizado_ms) VALUES(?,?,?,?,?,?)',[repo,numero,paquete,gravedad,estado,time]);
    const [r]=await q('SELECT id,actualizado_ms,estado_github,paquete,gravedad FROM ayuda_alertas WHERE repo=? AND numero=? FOR UPDATE',[repo,numero]);
    if(time<Number(r.actualizado_ms))return;
    if(time===Number(r.actualizado_ms)){
      if(estado===r.estado_github && paquete===r.paquete && gravedad===r.gravedad)return;
      // A igual marca, conservar una alerta abierta ante entregas fuera de orden.
      if(r.estado_github==='open' && estado!=='open')return;
    }
    const reset=estado==='open'?',cierre=NULL,verificacion=\'\'':'';
    await q('UPDATE ayuda_alertas SET paquete=?,gravedad=?,estado_github=?,actualizado_ms=?,revision=revision+1'+reset+' WHERE id=?',[paquete,gravedad,estado,time,r.id]);
  });
}
export default async request=>{
  const out=(status,message)=>Response.json({message},{status,headers:{'Cache-Control':'no-store'}});
  if(request.method!=='POST')return out(405,'Método no permitido.');
  const secret=process.env.DEPENDABOT_WEBHOOK_SECRET, repo=process.env.DEPENDABOT_REPOSITORY?.toLowerCase();
  if(!secret || secret.length<32 || !/^[\w.-]+\/[\w.-]+$/.test(repo||'')||repo.length>160)return out(503,'Integración pendiente de configurar.');
  try{
    const sig=request.headers.get('x-hub-signature-256')||'';
    if(!/^sha256=[a-f0-9]{64}$/.test(sig))return out(403,'Firma inválida.');
    const bytes=await readPayload(request), expected=createHmac('sha256',secret).update(bytes).digest();
    if(!timingSafeEqual(expected,Buffer.from(sig.slice(7),'hex')))return out(403,'Firma inválida.');
    let data;try{data=JSON.parse(bytes.toString('utf8'));}catch{fail(400,'JSON inválido.');}
    if(data?.repository?.full_name?.toLowerCase?.()!==repo)return out(403,'Repositorio no autorizado.');
    const event=request.headers.get('x-github-event');
    if(event==='ping')return out(200,'Conexión verificada.');
    if(event!=='dependabot_alert')return out(202,'Evento omitido.');
    await record(repo,data.alert);
    return out(200,'Aviso procesado.');
  }catch(err){
    console.error('[dependabot]',err.status||'storage');
    return out(err.status||503,err.status?err.message:'No se pudo registrar el aviso. Reenviar desde GitHub.');
  }
};
