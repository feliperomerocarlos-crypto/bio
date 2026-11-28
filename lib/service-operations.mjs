import { ticketId } from './access.mjs';
import { query, transaction, fail, RESPONSABLES, uuid } from './helpdesk-store.mjs';

const idOf = (value,label) => {
  const id=ticketId(value);
  if(!id) fail(400,'Revisa el identificador de '+label+'.');
  return id;
};
function field(value,min,max,label) {
  if(typeof value!=='string' || value.trim().length<min || value.trim().length>max) fail(400,'Revisa el campo '+label+'.');
  return value.trim();
}
function staff(value) {
  if(!RESPONSABLES.includes(value)) fail(400,'Selecciona un responsable autorizado.');
  return value;
}
const orderColumns='id, equipo, ticket, tipo, fecha, responsable, tarea, estado, resultado, inicio, cierre';
const alertColumns='id, repo, numero, paquete, gravedad, estado_github, responsable, impacto, verificacion, cierre, revision';
async function listRows(url,module) {
  const equipos=module==='ordenes' && url.searchParams.get('vista')==='equipos';
  const cursor=url.searchParams.get('antes');
  const max=cursor===null?Number.MAX_SAFE_INTEGER:idOf(cursor,'página');
  let sql,params=[max];
  if(equipos) sql='SELECT e.id_equipo AS id, p.nombre AS planta FROM equipos e JOIN plantas p ON p.id_planta=e.id_planta WHERE e.id_equipo<? ORDER BY e.id_equipo DESC LIMIT 26';
  else if(module==='ordenes'){
    const ticket=url.searchParams.get('ticket');
    let filter='';
    if(ticket!==null){filter=' AND ticket=?';params.push(idOf(ticket,'ticket'));}
    sql='SELECT '+orderColumns+' FROM ayuda_ordenes WHERE id<?'+filter+' ORDER BY id DESC LIMIT 26';
  }else sql='SELECT '+alertColumns+' FROM ayuda_alertas WHERE id<? ORDER BY id DESC LIMIT 26';
  const rows=await query(sql,params);
  return {rows:rows.slice(0,25),next:rows.length>25?rows[24].id:null,responsables:RESPONSABLES};
}
async function createOrder(body) {
  const equipo=idOf(body.equipo,'equipo'),ticket=body.ticket?idOf(body.ticket,'ticket'):null;
  const responsable=staff(body.responsable),tarea=field(body.tarea,5,500,'trabajo previsto');
  const {tipo,fecha,clave}=body;
  if(!['Preventivo','Correctivo'].includes(tipo) || (ticket && tipo!=='Correctivo')) fail(400,'Tipo de orden inválido para este vínculo.');
  if(typeof fecha!=='string' || !/^\d{4}-\d\d-\d\d$/.test(fecha) || fecha<'1000-01-01' || !Number.isFinite(Date.parse(fecha)) || new Date(fecha).toISOString().slice(0,10)!==fecha) fail(400,'Selecciona una fecha válida.');
  if(!uuid(clave)) fail(400,'Falta el identificador del envío.');
  return transaction(async q=>{
    if(!(await q('SELECT id_equipo FROM equipos WHERE id_equipo=?',[equipo])).length) fail(404,'Equipo inexistente.');
    if(ticket && !(await q('SELECT id FROM solicitudes_ayuda WHERE id=? FOR UPDATE',[ticket])).length) fail(404,'Ticket inexistente.');
    await q('INSERT IGNORE INTO ayuda_ordenes(clave,equipo,ticket,tipo,fecha,responsable,tarea) VALUES(?,?,?,?,?,?,?)',[clave,equipo,ticket,tipo,fecha,responsable,tarea]);
    const [row]=await q('SELECT '+orderColumns+' FROM ayuda_ordenes WHERE clave=? FOR UPDATE',[clave]);
    if(!row || Number(row.equipo)!==equipo || (Number(row.ticket)||null)!==ticket || row.fecha!==fecha || row.tipo!==tipo || row.responsable!==responsable || row.tarea!==tarea) fail(409,'Este envío ya se usó con otros datos.');
    return {id:row.id};
  });
}
async function changeOrder(body) {
  const id=idOf(body.id,'orden');
  return transaction(async q=>{
    const [row]=await q('SELECT estado,resultado FROM ayuda_ordenes WHERE id=? FOR UPDATE',[id]);
    if(!row) fail(404,'Orden inexistente.');
    if(body.estado==='En curso'){
      if(row.estado==='Programada') await q("UPDATE ayuda_ordenes SET estado='En curso',inicio=NOW(3) WHERE id=?",[id]);
      else if(row.estado!=='En curso') fail(409,'La orden ya fue cerrada.');
    }else if(body.estado==='Cerrada'){
      const note=field(body.resultado,10,500,'intervención y verificación');
      if(row.estado==='En curso') await q("UPDATE ayuda_ordenes SET estado='Cerrada',resultado=?,cierre=NOW(3) WHERE id=?",[note,id]);
      else if(row.estado!=='Cerrada' || row.resultado!==note) fail(409,'Actualiza la orden y comprueba su estado.');
    }else fail(400,'Estado de orden inválido.');
    return {id};
  });
}
async function reviewAlert(body) {
  const id=idOf(body.id,'alerta'),revision=idOf(body.revision,'revisión');
  return transaction(async q=>{
    const [row]=await q('SELECT estado_github,revision,cierre,impacto FROM ayuda_alertas WHERE id=? FOR UPDATE',[id]);
    if(!row) fail(404,'Alerta inexistente.');
    if(row.revision!==revision || row.cierre) fail(409,'Actualiza la alerta antes de continuar.');
    const owner=staff(body.responsable);
    const impact=field(body.impacto??row.impacto,0,500,'impacto sobre el servicio');
    if(body.action==='asignar') await q('UPDATE ayuda_alertas SET responsable=?,impacto=?,revision=revision+1 WHERE id=?',[owner,impact,id]);
    else if(body.action==='verificar'){
      if(row.estado_github==='open') fail(409,'GitHub todavía marca la alerta como abierta.');
      const note=field(body.verificacion,10,500,'evidencia de verificación');
      await q('UPDATE ayuda_alertas SET responsable=?,impacto=?,verificacion=?,cierre=NOW(3),revision=revision+1 WHERE id=?',[owner,impact,note,id]);
    }else fail(400,'Acción de seguridad inválida.');
    return {id};
  });
}
export async function serviceOperations(request,url,admin) {
  if(!admin) fail(403,'Acceso reservado al docente.');
  const module=url.searchParams.get('modulo');
  if(!['ordenes','alertas'].includes(module)) fail(400,'Módulo inválido.');
  if(request.method==='GET') return listRows(url,module);
  if(!['POST','PATCH'].includes(request.method)) fail(405,'Método no permitido.');
  const body=await request.json().catch(()=>null);
  if(!body || typeof body!=='object' || Array.isArray(body)) fail(400,'Formulario inválido.');
  if(module==='alertas' && request.method==='PATCH') return reviewAlert(body);
  if(module==='ordenes') return request.method==='POST'?createOrder(body):changeOrder(body);
  fail(405,'Método no permitido.');
}
