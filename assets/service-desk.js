// Paneles internos. Comparten la sesión en memoria de la mesa.
(() => {
  const api=BioVolt.fetchJSON;
  const security=document.createElement('button');
  security.type='button'; security.className='btn btn-outline btn-sm';security.textContent='Alertas de seguridad';
  $('#teacherExit').after(security);
  document.body.insertAdjacentHTML('beforeend','<dialog id="opsDialog" aria-labelledby="opsTitle"><div class="dlg"><div class="toolbar"><h2 class="panel-title" id="opsTitle"></h2><button class="btn btn-outline btn-sm" id="opsClose" type="button">Cerrar panel</button></div><div id="opsForm"></div><button class="btn btn-ghost btn-sm mt" id="opsRefresh" type="button">Actualizar lista</button><p class="small" id="opsMessage" role="status"></p><div class="stack" id="opsRows"></div><button id="opsMore" class="btn btn-outline btn-sm" type="button" hidden>Ver más</button></div></dialog>');
  const dialog=$('#opsDialog'),formRoot=$('#opsForm'),rows=$('#opsRows'),message=$('#opsMessage');
  let generation=0,sequence=0,module='',ticket='',cursor=null,equipCursor=null,people=[],pendingOrders=false;
  function clear(){
    generation++;sequence++;cursor=equipCursor=null;people=[];
    formRoot.replaceChildren();rows.replaceChildren();message.textContent='';$('#opsMore').hidden=true;
  }
  function scope(){
    security.hidden=!adminPinCache;
    if(!adminPinCache){if(dialog.open)dialog.close();clear();}
  }
  window.addEventListener('biovolt:scope',scope);scope();
  dialog.addEventListener('close',clear);
  $('#opsClose').onclick=()=>dialog.close();
  $('#openOrders').onclick=()=>{
    if(adminPinCache)open('ordenes');
    else {pendingOrders=true;$('#teacherAccess').click();}
  };
  $('#teacherDialog').addEventListener('close',()=>{
    if(pendingOrders && adminPinCache)open('ordenes');
    pendingOrders=false;
  });
  security.onclick=()=>open('alertas');
  window.addEventListener('biovolt:orders',e=>{if(adminPinCache)open('ordenes',e.detail);});
  function request(params={},body,method='GET'){
    if(!adminPinCache)throw Error('Vuelve a entrar con acceso docente.');
    const headers={'x-admin-pin':adminPinCache};
    if(body)headers['Content-Type']='application/json';
    return api('/api/tickets?'+new URLSearchParams({modulo:module,...params}),{method,headers,...(body?{body:JSON.stringify(body)}:{})});
  }
  const options=(values,selected='')=>values.map(v=>'<option'+(selected===v?' selected':'')+'>'+esc(v)+'</option>').join('');
  const noteField=(name,label)=>`<label class="field">${label}<textarea class="textarea" name="${name}" required minlength="10" maxlength="500"></textarea></label>`;
  const staffField=selected=>`<label class="field">Responsable<select class="select" name="responsable" required><option value="">Seleccionar</option>${options(people,selected)}</select></label>`;
  function orderRow(r){
    let controls='';
    if(r.estado==='Programada')controls='<button class="btn btn-outline btn-sm" type="submit">Iniciar intervención</button>';
    if(r.estado==='En curso')controls=noteField('resultado','Trabajo realizado y verificación')+'<button class="btn btn-outline btn-sm" type="submit">Verificar y cerrar orden</button>';
    return `<article class="card"><h3 class="ticket-title">Orden ${esc(r.id)} · ${esc(r.tipo)}</h3><p>${esc(r.tarea)}</p><p class="small">Equipo ${esc(r.equipo)} · ${esc(r.fecha)} · ${esc(r.responsable)} · ${esc(r.estado)}${r.ticket?' · BV-'+esc(r.ticket):''}</p>${r.resultado?'<p>'+esc(r.resultado)+'</p>':''}${controls?`<form class="form mt" data-order-id="${esc(r.id)}" data-next="${r.estado==='Programada'?'En curso':'Cerrada'}">${controls}</form>`:''}</article>`;
  }
  function alertRow(r){
    const severity={low:'Baja',medium:'Media',high:'Alta',critical:'Crítica'},state={open:'Abierta',fixed:'Corregida',dismissed:'Descartada',auto_dismissed:'Descartada automáticamente'};
    const url='https://github.com/'+r.repo.split('/').map(encodeURIComponent).join('/')+'/security/dependabot/'+encodeURIComponent(r.numero);
    const source=r.demo?'Aviso simulado para la revisión':`<a href="${esc(url)}" target="_blank" rel="noreferrer">Ver aviso #${esc(r.numero)} en GitHub</a>`;
    return `<article class="card"><h3 class="ticket-title">${esc(r.paquete)} · ${esc(severity[r.gravedad])}</h3><p class="small">GitHub: ${esc(state[r.estado_github])} · ${esc(r.responsable||'Sin asignar')}</p>${source}<p class="small">Procedimiento SEG-01 v1 · Revisión de dependencias</p>
      ${r.cierre?'<p>Revisión cerrada · '+esc(r.verificacion)+'</p><p>'+esc(r.impacto||'')+'</p>':`<form class="form mt" data-alert-id="${esc(r.id)}" data-revision="${esc(r.revision)}">${staffField(r.responsable)}<label class="field">Impacto sobre BioVolt<textarea class="textarea" name="impacto" maxlength="500">${esc(r.impacto||'')}</textarea></label><button class="btn btn-outline btn-sm" name="action" value="asignar">Guardar responsable e impacto</button>${r.estado_github==='open'?'':'<label class="field">Evidencia de revisión<textarea class="textarea" name="verificacion" maxlength="500"></textarea></label><button class="btn btn-outline btn-sm" name="action" value="verificar">Verificar y cerrar alerta</button>'}</form>`}</article>`;
  }
  async function load(append=false){
    const age=generation,seq=++sequence;
    const data=await request({...ticket&&{ticket},...append&&cursor&&{antes:cursor}});
    if(age!==generation||seq!==sequence)return;
    if(!append)rows.replaceChildren();
    people=data.responsables;
    rows.insertAdjacentHTML('beforeend',data.rows.map(module==='ordenes'?orderRow:alertRow).join(''));
    if(!rows.children.length)rows.textContent=module==='ordenes'?'Sin órdenes registradas.':'Sin alertas registradas.';
    cursor=data.next;$('#opsMore').hidden=!cursor;
  }
  async function equipment(){
    const age=generation;
    const data=await request({vista:'equipos',...equipCursor&&{antes:equipCursor}});
    if(age!==generation)return;
    for(const e of data.rows)$('#opsEquipo').add(new Option('Equipo '+e.id+' · '+e.planta,e.id));
    equipCursor=data.next;$('#opsMoreEquip').hidden=!equipCursor;
  }
  async function action(button,fn){
    if(button?.disabled)return;
    const age=generation;if(button)button.disabled=true;
    try{await fn();}catch(e){if(age===generation)message.textContent=e.message;}finally{if(button)button.disabled=false;}
  }
  function newOrder(){
    formRoot.innerHTML=`<details ${ticket?'open':''}><summary>Crear orden ${ticket?'correctiva para '+esc(ticket):'de mantenimiento'}</summary><form class="form mt" id="opsNew">
      <label class="field">Equipo<select class="select" id="opsEquipo" name="equipo" required><option value="">Selecciona el equipo</option></select></label><button id="opsMoreEquip" hidden class="btn btn-ghost btn-sm" type="button">Ver más equipos</button>
      <label class="field">Tipo<select class="select" name="tipo">${options(ticket?['Correctivo']:['Preventivo','Correctivo'])}</select></label>
      <label class="field">Fecha prevista<input class="input" type="date" name="fecha" required></label>${staffField('')}
      <label class="field">Trabajo previsto<textarea class="textarea" name="tarea" required minlength="5" maxlength="500"></textarea></label><button class="btn btn-primary btn-sm" type="submit">Guardar orden</button></form></details>`;
    const form=$('#opsNew');let clave=crypto.randomUUID();
    form.addEventListener('input',()=>{clave=crypto.randomUUID();});
    form.onsubmit=e=>{e.preventDefault();action(e.submitter,async()=>{
      const age=generation;const data=await request({},{...Object.fromEntries(new FormData(form)),ticket,clave},'POST');
      if(age!==generation)return;
      form.reset();clave=crypto.randomUUID();message.textContent='Orden '+data.id+' guardada.';await load();
    });};
    $('#opsMoreEquip').onclick=e=>action(e.currentTarget,equipment);
  }
  function open(which,linked=''){
    clear();module=which;ticket=linked;
    $('#opsTitle').textContent=which==='ordenes'?'Órdenes de mantenimiento'+(ticket?' · '+ticket:''):'Alertas de seguridad';
    if(!dialog.open)dialog.showModal();
    const age=generation;
    action(null,async()=>{await load();if(age===generation&&module==='ordenes'){newOrder();await equipment();}});
  }
  $('#opsRefresh').onclick=e=>action(e.currentTarget,()=>{if(module==='ordenes'&&(!$('#opsEquipo')||$('#opsEquipo').options.length<=1)){open(module,ticket);return;}return load();});
  $('#opsMore').onclick=e=>action(e.currentTarget,()=>load(true));
  rows.onsubmit=e=>{
    e.preventDefault();const form=e.target;const payload=Object.fromEntries(new FormData(form));
    if(module==='ordenes')Object.assign(payload,{id:form.dataset.orderId,estado:form.dataset.next});
    else Object.assign(payload,{id:form.dataset.alertId,revision:form.dataset.revision,action:e.submitter.value});
    action(e.submitter,async()=>{const age=generation;await request({},payload,'PATCH');if(age===generation){message.textContent='Cambio guardado.';await load();}});
  };
})();
