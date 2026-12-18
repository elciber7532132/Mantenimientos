let DB={vehicles:[],maintenances:[],documents:[],observations:[],weeklyReviews:[],oilCycles:[],settings:{alertDays:30,kmWarning:500}};
const API_BASE=(window.API_BASE_URL||'').replace(/\/$/,'');
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const fmt=n=>Number(n||0).toLocaleString('es-PE');
const money=n=>'S/ '+Number(n||0).toLocaleString('es-PE',{minimumFractionDigits:2,maximumFractionDigits:2});
const today=()=>new Date().toISOString().slice(0,10);
const dateFmt=s=>s?new Date(s+'T12:00:00').toLocaleDateString('es-PE'):'—';
const vehicle=id=>DB.vehicles.find(v=>String(v.id)===String(id));
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

async function api(url,opts={}){
 const headers={
  'Content-Type':'application/json',
  ...(opts.headers||{})
 };

 const r=await fetch(API_BASE+'/api'+url,{
  ...opts,
  headers
 });

 let data={};

 try{
  data=await r.json();
 }catch{}

 if(!r.ok){
  throw Error(data.error||'No se pudo completar la operación');
 }

 return data;
}
async function downloadAuthenticated(path,filename){

 const r=await fetch(API_BASE+path);

 if(!r.ok){
  let j={};
  try{j=await r.json()}catch{}
  throw new Error(j.error||'No se pudo descargar el archivo');
 }

 const blob=await r.blob();
 const url=URL.createObjectURL(blob);
 const link=document.createElement('a');

 link.href=url;
 link.download=filename;

 document.body.appendChild(link);
 link.click();
 link.remove();

 URL.revokeObjectURL(url);
}
function toast(msg){const t=$('#toast');t.textContent=msg;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2600)}
function kmState(rem){const c=DB.settings||{};const orange=Math.max(0,Number(c.orangeMinKm??100));const yellow=Math.max(orange,Number(c.yellowMinKm??500));const green=Math.max(yellow,Number(c.greenMinKm??1500));return rem<=orange?['Cambio urgente','bad']:rem<=yellow?['Pronto cambio','orange']:rem<=green?['En vigilancia','yellow']:['No urgente','ok']}
function oilDaysLeft(v){const cycle=activeOilCycle(v);const baseDate=cycle?.startDate||v.oilLastDate;if(!baseDate)return null;const d=new Date(baseDate+'T12:00:00');d.setMonth(d.getMonth()+Number(v.oilIntervalMonths||6));return Math.ceil((new Date(d.toDateString())-new Date(new Date().toDateString()))/86400000)}
function oilStatus(v){return kmState(oilRemain(v))}
function docState(date){if(!date)return ['Sin vencimiento','neutral'];const days=Math.ceil((new Date(date+'T23:59:59')-new Date())/86400000);return days<0?['Vencido','bad']:days<=30?['Por vencer','warn']:['Vigente','ok']}
function activeOilCycle(v){return (DB.oilCycles||[]).find(c=>String(c.vehicleId)===String(v.id)&&c.status==='En curso')}
function oilRemain(v){const c=activeOilCycle(v);const limit=c?Number(c.plannedKm):Number(v.oilNextKm||Number(v.oilLastKm||0)+Number(v.oilInterval||DB.settings?.oilIntervalKm||5000));return limit-Number(v.currentKm||0)}
function preventiveNextDate(v){if(!v.preventiveLastDate)return null;const d=new Date(v.preventiveLastDate+'T12:00:00');const n=Math.max(1,Number(v.preventiveIntervalValue||1));const u=v.preventiveIntervalUnit||'months';if(u==='days')d.setDate(d.getDate()+n);else if(u==='weeks')d.setDate(d.getDate()+7*n);else if(u==='years')d.setFullYear(d.getFullYear()+n);else d.setMonth(d.getMonth()+n);return d}
function preventiveStatus(v){const d=preventiveNextDate(v);if(!d)return ['Sin programar','neutral'];const days=Math.ceil((d-new Date())/86400000);return days<0?['Vencido','bad']:days<=7?['Próximo','warn']:['Al día','ok']}
function preventiveFrequency(v){return v.preventiveIntervalValue?`${v.preventiveIntervalValue} ${({days:'día(s)',weeks:'semana(s)',months:'mes(es)',years:'año(s)'})[v.preventiveIntervalUnit||'months']}`:'—'}
function vehicleLabel(v){return `${v.name}${v.plate?' · '+v.plate:''}`}
function showPage(name){if(name==='history'){if($('#historyVehicleDetail'))$('#historyVehicleDetail').hidden=true;if($('#historyVehiclesView'))$('#historyVehiclesView').hidden=false;}if(name==='documents'){if($('#documentVehicleDetail'))$('#documentVehicleDetail').hidden=true;if($('#documentsVehiclesView'))$('#documentsVehiclesView').hidden=false;}$$('.page').forEach(p=>p.hidden=p.id!==`page-${name}`);$$('.nav').forEach(n=>n.classList.toggle('active',n.dataset.page===name));const titles={dashboard:'Panel general',vehicles:'Vehículos',oil:'Cambios de aceite',weekly:'Revisión semanal',documents:'Documentos y SOAT',observations:'Observaciones',history:'Historial técnico',operations:'Control operativo',settings:'Configuración'};$('#pageTitle').textContent=titles[name]||name;render();window.scrollTo(0,0)}
function go(name){showPage(name)}
$$('.nav').forEach(b=>b.addEventListener('click',()=>go(b.dataset.page)));
$$('[data-go]').forEach(b=>b.addEventListener('click',()=>go(b.dataset.go)));
$('#today').textContent=new Date().toLocaleDateString('es-PE',{weekday:'short',day:'numeric',month:'short',year:'numeric'});
$('#year').textContent=new Date().getFullYear();
$('#exportBtn').onclick=()=>downloadAuthenticated('/api/export','respaldo-martinez.json').then(()=>toast('Respaldo descargado')).catch(e=>toast(e.message));
function allAlerts(){
 const a=[];
 DB.vehicles.filter(v=>v.active).forEach(v=>{const rem=oilRemain(v),days=oilDaysLeft(v),st=oilStatus(v);if(st[1]!=='ok')a.push({level:st[1],title:`Cambio de aceite: ${vehicleLabel(v)}`,desc:rem<=0?`Excedido por ${fmt(-rem)} km`:days!==null&&days<=0?`Intervalo de tiempo vencido hace ${fmt(-days)} días`:`Faltan ${fmt(rem)} km o ${days===null?'—':fmt(days)+' días'} para el servicio`});const pd=preventiveNextDate(v),ps=preventiveStatus(v);if(pd&&ps[1]!=='ok')a.push({level:ps[1]==='bad'?'bad':'warn',title:`Chequeo preventivo: ${vehicleLabel(v)}`,desc:`${ps[0]} · fecha programada ${pd.toLocaleDateString('es-PE')}`})});
 DB.documents.forEach(d=>{const st=docState(d.expiryDate);if(st[1]!=='ok'&&st[1]!=='neutral')a.push({level:st[1],title:`${d.type}: ${vehicleLabel(vehicle(d.vehicleId)||{name:'Vehículo'})}`,desc:st[1]==='bad'?`Venció el ${dateFmt(d.expiryDate)}`:`Vence el ${dateFmt(d.expiryDate)}`})});
 return a;
}

let selectedObservationVehicle=null;
function renderObservationVehicles(){
 const cards=$('#observationVehicleCards');
 if(cards) cards.innerHTML=DB.vehicles.filter(v=>v.active).map(v=>{
   const list=(DB.observations||[]).filter(o=>String(o.vehicleId)===String(v.id));
   const pending=list.filter(o=>(o.status||'Pendiente')!=='Resuelto').length;
   const resolved=list.length-pending;
   return `<article class="vehicle-card"><button class="vehicle-card-main" onclick="openObservationVehicle('${v.id}')"><span class="vehicle-card-icon">☷</span><span class="vehicle-card-state pill ${pending?'warn':'ok'}">${pending?'Pendientes':'Al día'}</span><h3>${esc(v.name)}</h3><p class="vehicle-plate">${esc(v.plate||'PLACA NO REGISTRADA')}</p><div class="vehicle-card-km"><small>OBSERVACIONES REGISTRADAS</small><strong>${list.length}</strong></div><div class="vehicle-card-footer"><span>${pending} pendientes · ${resolved} resueltas</span><b class="card-arrow">Ver observaciones ↗</b></div></button></article>`;
 }).join('')||'<div class="panel empty">No hay vehículos activos registrados.</div>';
 if(selectedObservationVehicle && $('#observationVehicleDetail') && !$('#observationVehicleDetail').hidden) openObservationVehicle(selectedObservationVehicle);
}
window.openObservationVehicle=function(id){
 selectedObservationVehicle=id;
 const v=vehicle(id); if(!v)return;
 const list=(DB.observations||[]).filter(o=>String(o.vehicleId)===String(id)).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));
 $('#observationsVehiclesView').hidden=true;
 const d=$('#observationVehicleDetail'); d.hidden=false;
 d.innerHTML=`<div class="record-detail-head"><div><span class="eyebrow">HISTORIAL DE OBSERVACIONES</span><h2>${esc(v.name)}</h2><p>${esc(v.plate||'Sin placa')} · ${list.length} observación(es)</p></div><div class="record-detail-actions"><button class="btn btn-primary" onclick="addVehicleObservation('${v.id}')">＋ Nueva observación</button><button class="btn btn-light" onclick="closeObservationVehicle()">← Volver a vehículos</button></div></div><div class="observation-detail-list">${list.length?list.map(o=>{const done=(o.status||'Pendiente')==='Resuelto';return `<article class="obs-card ${done?'obs-resolved':''}"><div class="obs-meta"><span>${dateFmt(o.date)}</span><span class="pill ${o.priority==='Alta'?'bad':o.priority==='Baja'?'neutral':'warn'}">Prioridad ${esc(o.priority||'Media')}</span></div><p>${esc(o.text)}</p><div class="obs-meta"><span class="pill ${done?'ok':'warn'}">${done?'Resuelto':'Pendiente'}</span><div class="obs-actions">${done?'<span class="resolved-label">Solucionado</span>':`<button class="btn btn-primary btn-resolve" onclick="setObservation('${o.id}','Resuelto')">✓ Marcar como resuelto</button>`}<button class="action-btn" onclick="editObservation('${o.id}')">Editar</button></div></div></article>`}).join(''):'<div class="panel empty">Este vehículo todavía no tiene observaciones. Puedes registrar la primera.</div>'}</div>`;
};
window.closeObservationVehicle=function(){ selectedObservationVehicle=null; $('#observationVehicleDetail').hidden=true; $('#observationsVehiclesView').hidden=false; };
window.addVehicleObservation=function(id){openObservationModal(id);};
function openObservationModal(vehicleId=null){
 openModal('Nueva observación',[
  {name:'vehicleId',label:'Vehículo',type:'select',options:vehicleOptions(),required:true,value:vehicleId||''},
  {name:'date',label:'Fecha',type:'date',value:today(),required:true},
  {name:'priority',label:'Prioridad',type:'select',value:'Media',options:['Baja','Media','Alta'].map(x=>({value:x,label:x}))},
  {name:'text',label:'Observación / incidencia',type:'textarea',full:true,required:true}
 ],d=>api('/observations',{method:'POST',body:JSON.stringify({...d,status:'Pendiente'})}));
}
function renderOperations(){
 const active=DB.vehicles.filter(v=>v.active);
 const rows=active.map(v=>{
  const orders=(DB.maintenances||[]).filter(m=>String(m.vehicleId)===String(v.id)&&['Pendiente','En proceso'].includes(m.status||'Realizado'));
  const urgent=(DB.observations||[]).filter(o=>String(o.vehicleId)===String(v.id)&&(o.status||'Pendiente')!=='Resuelto'&&o.priority==='Alta');
  const review=(DB.weeklyReviews||[]).filter(r=>String(r.vehicleId)===String(v.id)).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')))[0];
  const reasons=[]; if(orders.length) reasons.push(`${orders.length} orden(es) pendiente(s) o en proceso`); if(urgent.length) reasons.push(`${urgent.length} observación(es) de prioridad alta`); if(review?.result==='Requiere atención') reasons.push('Última inspección requiere atención');
  const working=orders.some(m=>m.status==='En proceso'); const status=working?'En mantenimiento':(orders.length||urgent.length||review?.result==='Requiere atención'?'Requiere revisión':'Disponible');
  return {v,review,reasons,status,tone:working?'warn':status==='Disponible'?'ok':'bad'};
 });
 const stats=$('#operationsStats'); if(stats) stats.innerHTML=[['Disponibles',rows.filter(x=>x.status==='Disponible').length,'Sin pendientes registrados'],['En mantenimiento',rows.filter(x=>x.status==='En mantenimiento').length,'Órdenes en proceso'],['Requieren revisión',rows.filter(x=>x.status==='Requiere revisión').length,'Pendientes o alertas altas'],['Órdenes abiertas',rows.reduce((n,x)=>n+(DB.maintenances||[]).filter(m=>String(m.vehicleId)===String(x.v.id)&&['Pendiente','En proceso'].includes(m.status||'Realizado')).length,0),'Pendientes y en proceso']].map(x=>`<div class="stat"><div class="stat-top"><span>${x[0]}</span></div><strong>${fmt(x[1])}</strong><small>${x[2]}</small></div>`).join('');
 const table=$('#availabilityTable'); if(table) table.innerHTML=rows.map(x=>`<tr><td class="vehicle-name">${esc(x.v.name)}</td><td>${esc(x.v.plate||'—')}</td><td><span class="pill ${x.tone}">${x.status}</span></td><td>${esc(x.reasons.join(' · ')||'Sin pendientes registrados')}</td><td>${dateFmt(x.review?.date)}</td></tr>`).join('')||emptyRow(5);
 renderExpenseAnalysis();
}

function renderExpenseAnalysis(){
 const vehicles=$('#expenseVehicle'), types=$('#expenseType');
 if(!vehicles||!types)return;
 const selectedVehicle=vehicles.value, selectedType=types.value;
 const all=(DB.maintenances||[]).filter(m=>(m.status||'Realizado')!=='Anulado');
 const vehicleOptions=DB.vehicles.map(v=>`<option value="${esc(v.id)}">${esc(vehicleLabel(v))}</option>`).join('');
 if(vehicles.dataset.ready!=='1'){vehicles.innerHTML='<option value="">Todos los vehículos</option>'+vehicleOptions;vehicles.dataset.ready='1';}
 const typeNames=[...new Set(all.map(m=>String(m.type||'Sin tipo').trim()))].sort((a,b)=>a.localeCompare(b,'es'));
 if(types.dataset.ready!=='1'){types.innerHTML='<option value="">Todos los tipos</option>'+typeNames.map(t=>`<option value="${esc(t)}">${esc(t)}</option>`).join('');types.dataset.ready='1';}
 if(selectedVehicle)vehicles.value=selectedVehicle;if(selectedType)types.value=selectedType;
 const search=($('#expenseSearch')?.value||'').trim().toLocaleLowerCase('es');
 const from=$('#expenseFrom')?.value||'',to=$('#expenseTo')?.value||'';
 const filtered=all.filter(m=>{
  const v=vehicle(m.vehicleId)||{name:'Vehículo',plate:''};
  const matchText=!search||`${v.name} ${v.plate||''}`.toLocaleLowerCase('es').includes(search);
  return matchText&&(!vehicles.value||String(m.vehicleId)===vehicles.value)&&(!types.value||String(m.type||'Sin tipo')===types.value)&&(!from||String(m.date||'')>=from)&&(!to||String(m.date||'')<=to);
 });
 const sum=(key)=>filtered.reduce((n,m)=>n+Number(m[key]||0),0);
 const total=m=>Number(m.totalCost??m.cost??(Number(m.laborCost||0)+Number(m.partsCost||0)));
 const totalCost=filtered.reduce((n,m)=>n+total(m),0);
 const stats=$('#expenseStats'); if(stats)stats.innerHTML=[
  ['Intervenciones',fmt(filtered.length),'Servicios no anulados'],
  ['Mano de obra',money(sum('laborCost')),'Costo acumulado'],
  ['Repuestos',money(sum('partsCost')),'Costo acumulado'],
  ['Total registrado',money(totalCost),'Según filtros aplicados']
 ].map((x,i)=>`<div class="stat expense-stat expense-stat-${i}"><div class="stat-top"><span>${x[0]}</span></div><strong>${x[1]}</strong><small>${x[2]}</small></div>`).join('');
 const grouped=DB.vehicles.map(v=>{const list=filtered.filter(m=>String(m.vehicleId)===String(v.id));return {v,count:list.length,labor:list.reduce((n,m)=>n+Number(m.laborCost||0),0),parts:list.reduce((n,m)=>n+Number(m.partsCost||0),0),total:list.reduce((n,m)=>n+total(m),0)}}).filter(x=>x.count).sort((a,b)=>b.total-a.total);
 const et=$('#expenseTable');if(et)et.innerHTML=grouped.map(x=>`<tr><td class="vehicle-name">${esc(vehicleLabel(x.v))}</td><td>${fmt(x.count)}</td><td>${money(x.labor)}</td><td>${money(x.parts)}</td><td><b>${money(x.total)}</b></td></tr>`).join('')||emptyRow(5,'No hay gastos que coincidan con los filtros seleccionados.');
 const details=[...filtered].sort((a,b)=>String(b.date||'').localeCompare(String(a.date||''))||String(b.id||'').localeCompare(String(a.id||'')));
 const detailTable=$('#expenseDetailTable');
 if(detailTable)detailTable.innerHTML=details.map(m=>{const v=vehicle(m.vehicleId);const labor=Number(m.laborCost||0),parts=Number(m.partsCost||0),status=m.status||'Realizado';const amount=total(m);return `<tr><td>${dateFmt(m.date)}</td><td class="vehicle-name">${esc(v?vehicleLabel(v):'Vehículo no identificado')}</td><td><b>${esc(m.type||m.workKind||'Sin tipo')}</b></td><td class="expense-description-cell">${esc(m.description||m.parts||'Sin descripción')}</td><td>${m.km!=null?fmt(m.km)+' km':'—'}</td><td>${esc(m.provider||'—')}</td><td>${money(labor)}</td><td>${money(parts)}</td><td><b>${money(amount)}</b></td><td><span class="expense-status ${status==='Realizado'?'is-done':status==='Anulado'?'is-cancelled':'is-pending'}">${esc(status)}</span></td></tr>`}).join('')||emptyRow(10,'No hay intervenciones que coincidan con los filtros seleccionados.');
 const detailCount=$('#expenseDetailCount');if(detailCount)detailCount.textContent=`${details.length} ${details.length===1?'registro':'registros'}`;
 const chart=$('#expenseChart'),max=Math.max(1,...grouped.map(x=>x.total));
 if(chart)chart.innerHTML=grouped.length?grouped.slice(0,8).map(x=>`<div class="expense-bar-row"><div class="expense-bar-label"><b>${esc(x.v.name)}</b><span>${esc(x.v.plate||'Sin placa')}</span></div><div class="expense-bar-track"><span style="width:${Math.max(x.total?2:0,x.total/max*100)}%"></span></div><strong>${money(x.total)}</strong></div>`).join(''):'<div class="empty">No hay importes para mostrar con estos filtros.</div>';
 const period=$('#expensePeriod');if(period)period.textContent=`${filtered.length} registro(s) encontrados · ${grouped.length} vehículo(s) · ${from?dateFmt(from):'Inicio'} al ${to?dateFmt(to):'Hoy / último registro'}`;
}


['expenseSearch','expenseVehicle','expenseType','expenseFrom','expenseTo'].forEach(id=>{const el=$('#'+id);if(el)el.addEventListener(id==='expenseSearch'?'input':'change',renderExpenseAnalysis);});
$('#expenseReset')?.addEventListener('click',()=>{['expenseSearch','expenseVehicle','expenseType','expenseFrom','expenseTo'].forEach(id=>{const el=$('#'+id);if(el)el.value='';});renderExpenseAnalysis();});

function render(){
 const active=DB.vehicles.filter(v=>v.active), alerts=allAlerts(), expired=alerts.filter(a=>a.level==='bad').length;
 $('#alertStrip').hidden=!alerts.length;$('#alertStrip').textContent=alerts.length?`⚠ ${alerts.length} alerta(s): ${expired} vencida(s) y ${alerts.length-expired} próxima(s). Revisa el panel de alertas.`:'';
 $('#stats').innerHTML=[
  ['Vehículos activos',active.length,'Unidades registradas','▣'],
  ['Alertas pendientes',alerts.length,`${expired} requieren atención inmediata`,'⚑'],
  ['Aceite urgente o pronto',active.filter(v=>['bad','orange'].includes(oilStatus(v)[1])).length,'Rojo y naranja en el semáforo','◉'],
  ['Documentos por vencer',DB.documents.filter(d=>docState(d.expiryDate)[1]!=='ok').length,'SOAT y otros documentos','▤']
 ].map(x=>`<div class="stat"><div class="stat-top"><span>${x[0]}</span><span class="stat-icon">${x[3]}</span></div><strong>${fmt(x[1])}</strong><small>${x[2]}</small></div>`).join('');
 $('#alertsList').innerHTML=alerts.length?alerts.slice(0,7).map(a=>`<div class="alert-item"><div class="alert-symbol ${a.level==='bad'?'red':''}">${a.level==='bad'?'!':'◷'}</div><div><b>${esc(a.title)}</b><small>${esc(a.desc)}</small></div></div>`).join(''):'<div class="empty">No hay alertas pendientes. La flota está al día.</div>';
 const ok=active.filter(v=>oilRemain(v)>Number(DB.settings?.greenMinKm??1500)).length,soon=active.length-ok;
 $('#fleetStatus').innerHTML=`<div class="fleet-row"><span>Dentro del rango de mantenimiento</span><b>${ok}</b></div><div class="bar"><span style="width:${active.length?ok/active.length*100:0}%"></span></div><div class="fleet-row"><span>Requieren seguimiento</span><b>${soon}</b></div><div class="bar"><span style="width:${active.length?soon/active.length*100:0}%;background:#dfa13e"></span></div><div class="fleet-row"><span>Documentos vigentes</span><b>${DB.documents.filter(d=>docState(d.expiryDate)[1]==='ok').length}</b></div>`;
 const oil=[...active].sort((a,b)=>oilRemain(a)-oilRemain(b));
 $('#dashboardOil').innerHTML=oil.slice(0,6).map(v=>{let r=oilRemain(v),s=oilStatus(v);return `<tr><td class="vehicle-name">${esc(v.name)}</td><td>${esc(v.plate||'—')}</td><td>${fmt(v.currentKm)}</td><td>${fmt(activeOilCycle(v)?.plannedKm??v.oilNextKm??(Number(v.oilLastKm||0)+Number(v.oilInterval||5000)))}</td><td>${fmt(r)} km</td><td><span class="pill ${s[1]}">${s[0]}</span></td></tr>`}).join('')||emptyRow(6);
 const vehicleCards=$('#vehicleCards'); if(vehicleCards) vehicleCards.innerHTML=filteredVehicles().map(v=>{const st=oilStatus(v);return `<article class="vehicle-card ${v.active?'':'is-inactive'}"><button class="vehicle-card-main" onclick="openVehicleDetail('${v.id}')"><span class="vehicle-card-icon">▣</span><span class="vehicle-card-state pill ${v.active?'ok':'neutral'}">${v.active?'Activo':'Inactivo'}</span><h3>${esc(v.name)}</h3><p class="vehicle-plate">${esc(v.plate||'PLACA NO REGISTRADA')}</p><div class="vehicle-card-km"><small>KILOMETRAJE ACTUAL</small><strong>${fmt(v.currentKm)} <small>km</small></strong></div><div class="vehicle-card-footer"><span>ACEITE</span><b class="${st[1]}">${esc(st[0])}</b><span class="card-arrow">Ver vehículo ↗</span></div></button><div class="vehicle-card-actions"><button class="action-btn" onclick="editVehicle('${v.id}')">Editar</button><button class="action-btn" onclick="toggleVehicle('${v.id}')">${v.active?'Desactivar':'Activar'}</button><button class="action-btn danger" onclick="deleteVehicle('${v.id}')">Eliminar</button></div></article>`}).join('')||'<div class="panel empty">No hay vehículos que coincidan con la búsqueda.</div>';
 $('#oilTable').innerHTML=oil.map(v=>{let r=oilRemain(v),s=oilStatus(v);const ls=lastOilService(v),cy=activeOilCycle(v);return `<tr><td class="vehicle-name">${esc(v.name)}<span class="sub">${esc(v.plate||'Sin placa')}</span></td><td>${dateFmt(ls?.date||cy?.startDate||v.oilLastDate)}<span class="sub">${fmt(ls?.km??cy?.startKm??v.oilLastKm)} km</span></td><td>${fmt(v.currentKm)} km</td><td>${fmt(cy?.plannedKm??v.oilNextKm??(Number(v.oilLastKm||0)+Number(v.oilInterval||5000)))} km</td><td>${fmt(r)} km</td><td><span class="pill ${s[1]}">${s[0]}</span></td><td><button class="action-btn" onclick="registerOil('${v.id}')">Registrar cambio</button> <button class="action-btn" onclick="configureOilVehicle('${v.id}')">Configurar</button></td></tr>`}).join('')||emptyRow(7);
 const cycles=(DB.oilCycles||[]).slice().sort((a,b)=>String(b.startDate||'').localeCompare(String(a.startDate||''))||Number(b.number||0)-Number(a.number||0));
 const cycleRows=$('#oilCyclesTable'); if(cycleRows) cycleRows.innerHTML=cycles.map(c=>{const v=vehicle(c.vehicleId)||{name:'Vehículo eliminado'};const period=`${dateFmt(c.startDate)} – ${c.endDate?dateFmt(c.endDate):'en curso'}`;const dist=c.distanceKm===null||c.distanceKm===undefined?Math.max(0,Number(v.currentKm||0)-Number(c.startKm||0)):c.distanceKm;return `<tr><td><b>#${String(c.number||1).padStart(3,'0')}</b></td><td class="vehicle-name">${esc(vehicleLabel(v))}<span class="sub">${period}</span></td><td>${fmt(c.startKm)} → ${fmt(c.plannedKm)} km</td><td>${fmt(dist)} km</td><td><span class="pill ${c.status==='Cerrado'?'ok':'warn'}">${esc(c.status)}</span></td></tr>`}).join('')||emptyRow(5);
 const cfgBody=$('#oilVehicleSettings'); if(cfgBody) cfgBody.innerHTML=DB.vehicles.map(v=>`<tr><td class="vehicle-name">${esc(vehicleLabel(v))}</td><td>${fmt(v.currentKm)} km</td><td>${fmt(v.oilLastKm)} km</td><td>${fmt(v.oilInterval||DB.settings?.oilIntervalKm||5000)} km</td><td>${fmt(activeOilCycle(v)?.plannedKm??v.oilNextKm??(Number(v.oilLastKm||0)+Number(v.oilInterval||DB.settings?.oilIntervalKm||5000)))} km</td><td><button class="action-btn" onclick="configureOilVehicle('${v.id}')">Configurar</button></td></tr>`).join('')||emptyRow(6);
 const sf=$('#oilSettingsForm'); if(sf&&!sf.dataset.loaded){const c=DB.settings||{};sf.elements.oilIntervalKm.value=c.oilIntervalKm??5000;sf.elements.greenMinKm.value=c.greenMinKm??1500;sf.elements.yellowMinKm.value=c.yellowMinKm??500;sf.elements.orangeMinKm.value=c.orangeMinKm??100;if(sf.elements.earlyOilChangeRestartsCycle)sf.elements.earlyOilChangeRestartsCycle.checked=!!c.earlyOilChangeRestartsCycle;sf.dataset.loaded='1';}
 const rule=$('#oilRulesNotice'); if(rule){const c=DB.settings||{};rule.textContent=`Semáforo configurable: verde más de ${fmt(c.greenMinKm??1500)} km · amarillo ${fmt(c.yellowMinKm??500)}–${fmt(c.greenMinKm??1500)} km · naranja ${fmt(c.orangeMinKm??100)}–${fmt(c.yellowMinKm??500)} km · rojo ${fmt(c.orangeMinKm??100)} km o menos. El intervalo actual es ${fmt(c.oilIntervalKm??5000)} km.`;}
 const c=DB.settings||{};const lg=$('#legendGreen');if(lg)lg.textContent=`Más de ${fmt(c.greenMinKm??1500)} km`;const ly=$('#legendYellow');if(ly)ly.textContent=`${fmt(c.yellowMinKm??500)}–${fmt(c.greenMinKm??1500)} km`;const lo=$('#legendOrange');if(lo)lo.textContent=`${fmt(c.orangeMinKm??100)}–${fmt(c.yellowMinKm??500)} km`;const lr=$('#legendRed');if(lr)lr.textContent=`${fmt(c.orangeMinKm??100)} km o menos`;
 const dvc=$('#documentVehicleCards'); if(dvc) dvc.innerHTML=DB.vehicles.filter(v=>v.active).map(v=>{const docs=DB.documents.filter(d=>String(d.vehicleId)===String(v.id));const expired=docs.filter(d=>docState(d.expiryDate)[1]==='bad').length;const due=docs.filter(d=>docState(d.expiryDate)[1]==='warn').length;return `<article class="vehicle-card"><button class="vehicle-card-main" onclick="openDocumentVehicle('${v.id}')"><span class="vehicle-card-icon">▤</span><span class="vehicle-card-state pill ${expired?'bad':due?'warn':'ok'}">${expired?expired+' vencido(s)':due?due+' por vencer':'Documentos'}</span><h3>${esc(v.name)}</h3><p class="vehicle-plate">${esc(v.plate||'PLACA NO REGISTRADA')}</p><div class="vehicle-card-km"><small>DOCUMENTOS REGISTRADOS</small><strong>${docs.length}</strong></div><div class="vehicle-card-footer"><span>SOAT · REVISIÓN TÉCNICA · OTROS</span><b class="card-arrow">Ver documentos ↗</b></div></button></article>`}).join('')||'<div class="panel empty">No hay vehículos activos.</div>';
 const schedule=$('#preventiveScheduleTable'); if(schedule) schedule.innerHTML=active.map(v=>{const next=preventiveNextDate(v),st=preventiveStatus(v);return `<tr><td class="vehicle-name">${esc(vehicleLabel(v))}</td><td>${dateFmt(v.preventiveLastDate)}</td><td>${esc(preventiveFrequency(v))}</td><td>${next?next.toLocaleDateString('es-PE'):'—'}</td><td><span class="pill ${st[1]}">${st[0]}</span></td><td><button class="action-btn" onclick="configurePreventive('${v.id}')">Configurar</button></td></tr>`}).join('')||emptyRow(6);
 const wr=DB.weeklyReviews||[];const weekStart=new Date();weekStart.setDate(weekStart.getDate()-((weekStart.getDay()+6)%7));weekStart.setHours(0,0,0,0);const weekEnd=new Date(weekStart);weekEnd.setDate(weekEnd.getDate()+7);const thisWeek=wr.filter(x=>{const d=new Date(x.date+'T12:00:00');return d>=weekStart&&d<weekEnd});
 $('#weeklyStats').innerHTML=[['Revisiones esta semana',thisWeek.length,'Inspecciones registradas'],['Conformes',thisWeek.filter(x=>x.result==='Conforme').length,'Sin observaciones'],['Requieren atención',thisWeek.filter(x=>x.result==='Requiere atención').length,'Revisar incidencias'],['Vehículos activos',active.length,'Unidades en flota']].map(x=>`<div class="stat"><div class="stat-top"><span>${x[0]}</span></div><strong>${fmt(x[1])}</strong><small>${x[2]}</small></div>`).join('');
 $('#weeklyTable').innerHTML=wr.map(r=>`<tr><td>${dateFmt(r.date)}</td><td class="vehicle-name">${esc(vehicleLabel(vehicle(r.vehicleId)||{name:'Eliminado'}))}</td><td>${fmt(r.km)} km</td><td>${esc(r.tires)}</td><td>${esc(r.brakes)}</td><td>${esc(r.lights)}</td><td>${esc(r.fluids)}</td><td><span class="pill ${r.result==='Conforme'?'ok':r.result==='Requiere atención'?'bad':'warn'}">${esc(r.result)}</span></td><td><button class="action-btn" onclick="editWeekly('${r.id}')">Editar</button> <button class="action-btn danger" onclick="deleteWeekly('${r.id}')">Eliminar</button></td></tr>`).join('')||emptyRow(9);
 renderObservationVehicles();
 renderOperations();

 // Los filtros de trabajos/estados se muestran únicamente dentro del detalle de cada vehículo.
 const historyListFilters=$('#historyVehiclesView .filters');
 if(historyListFilters){historyListFilters.hidden=true;historyListFilters.style.display='none';}
 const hq='';
 const hvc=$('#historyVehicleCards'); if(hvc) hvc.innerHTML=DB.vehicles.filter(v=>v.active).map(v=>{const records=(DB.maintenances||[]).filter(m=>String(m.vehicleId)===String(v.id)&&(m.status||'Realizado')!=='Anulado');const weekly=(DB.weeklyReviews||[]).filter(r=>String(r.vehicleId)===String(v.id));const observations=(DB.observations||[]).filter(o=>String(o.vehicleId)===String(v.id));return `<article class="vehicle-card"><button class="vehicle-card-main" onclick="openHistoryVehicle('${v.id}')"><span class="vehicle-card-icon">▣</span><span class="vehicle-card-state pill ok">Activo</span><h3>${esc(v.name)}</h3><p class="vehicle-plate">${esc(v.plate||'PLACA NO REGISTRADA')}</p><div class="vehicle-card-km"><small>REGISTROS TÉCNICOS</small><strong>${records.length+weekly.length+observations.length}</strong></div><div class="vehicle-card-footer"><span>${records.length} intervenciones · ${weekly.length} revisiones</span><b class="card-arrow">Ver historial ↗</b></div></button></article>`}).join('')||'<div class="panel empty">No hay vehículos que coincidan con la búsqueda.</div>';
 const ohv=$('#oilHistoryVehicle'); if(ohv){const old=ohv.value;ohv.innerHTML='<option value="all">Todos los vehículos</option>'+DB.vehicles.map(v=>`<option value="${esc(v.id)}">${esc(vehicleLabel(v))}</option>`).join('');ohv.value=[...ohv.options].some(o=>o.value===old)?old:'all';}
 const osv=$('#oilHistoryVehicle')?.value||'all';
 const osb=$('#oilServicesTable'); if(osb) osb.innerHTML=(DB.maintenances||[]).filter(m=>/aceite/i.test(m.type||'')&&(osv==='all'||String(m.vehicleId)===osv)).sort((x,y)=>String(y.date||'').localeCompare(String(x.date||''))||String(y.createdAt||'').localeCompare(String(x.createdAt||''))).map(m=>{const v=vehicle(m.vehicleId)||{name:'Vehículo eliminado'};const st=m.status||'Realizado';return `<tr><td>${dateFmt(m.date)}</td><td class="vehicle-name">${esc(vehicleLabel(v))}</td><td>${fmt(m.km)} km</td><td><span class="pill ${st==='Realizado'?'ok':st==='Anulado'?'neutral':'warn'}">${esc(st)}</span></td></tr>`}).join('')||emptyRow(4);
 const vehicleFilter=$('#historyVehicle'); if(vehicleFilter){const old=vehicleFilter.value;vehicleFilter.innerHTML='<option value="all">Todos los vehículos</option>'+DB.vehicles.map(v=>`<option value="${esc(v.id)}">${esc(vehicleLabel(v))}</option>`).join('');vehicleFilter.value=[...vehicleFilter.options].some(o=>o.value===old)?old:'all';}
 renderDriverNotifications();
}
function timelineItems(vid){
 const ok=x=>vid==='all'||String(x.vehicleId)===String(vid);const name=id=>vehicleLabel(vehicle(id)||{name:'Vehículo eliminado'});const items=[];
 (DB.maintenances||[]).filter(ok).forEach(m=>{const oil=/aceite/i.test(m.type||'');items.push({date:m.date,sort:m.createdAt||'',vehicle:name(m.vehicleId),src:oil?'Cambio de aceite':(m.workKind||'Mantenimiento'),tone:oil?'orange':'ok',detail:`${m.type||''}${m.description?' · '+m.description:''}${m.provider?' · '+m.provider:''}${m.oilCycleAction?' · '+m.oilCycleAction:''}`,km:m.km,status:m.status||'Realizado'})});
 (DB.weeklyReviews||[]).filter(ok).forEach(r=>items.push({date:r.date,sort:r.createdAt||'',vehicle:name(r.vehicleId),src:'Revisión semanal',tone:r.result==='Conforme'?'ok':r.result==='Requiere atención'?'bad':'warn',detail:`Resultado: ${r.result||'—'}${r.notes?' · '+r.notes:''}`,km:r.km,status:r.result}));
 (DB.observations||[]).filter(ok).forEach(o=>items.push({date:o.date,sort:o.createdAt||'',vehicle:name(o.vehicleId),src:'Observación',tone:o.priority==='Alta'?'bad':'warn',detail:`${o.priority||''} · ${o.text||''}`,km:null,status:o.status}));
 (DB.documents||[]).filter(ok).forEach(d=>items.push({date:d.issueDate||(d.createdAt||'').slice(0,10),sort:d.createdAt||'',vehicle:name(d.vehicleId),src:'Documento',tone:'neutral',detail:`${d.type||''}${d.number?' '+d.number:''} · vence ${dateFmt(d.expiryDate)}`,km:null,status:''}));
 (DB.maintenanceAudit||[]).filter(a=>ok(a)&&(a.area==='Vehículo'||a.action==='CONFIGURACIÓN ACEITE')).forEach(a=>items.push({date:(a.at||'').slice(0,10),sort:a.at||'',vehicle:a.vehicleName||'—',src:a.area==='Vehículo'?'Vehículo':'Config. aceite',tone:'neutral',detail:`${a.action}: ${a.detail||''}`,km:null,status:''}));
 return items.sort((x,y)=>String(y.date||'').localeCompare(String(x.date||''))||String(y.sort).localeCompare(String(x.sort)));
}
function lastOilService(v){return (DB.maintenances||[]).filter(m=>String(m.vehicleId)===String(v.id)&&/aceite/i.test(m.type||'')&&(m.status||'Realizado')!=='Anulado').sort((x,y)=>String(y.date||'').localeCompare(String(x.date||''))||Number(y.km||0)-Number(x.km||0))[0]}
async function submitOil(v,d){
 const c=activeOilCycle(v);
 if(c){const km=Number(d.km),planned=Number(c.plannedKm),interval=Number(c.intervalKm)||Number(v.oilInterval)||5000,flag=!!DB.settings?.earlyOilChangeRestartsCycle;
  const msg=km<planned&&!flag
   ?`CAMBIO ANTICIPADO a ${fmt(km)} km.\n\nEl ciclo actual (${fmt(c.startKm)} → ${fmt(planned)} km) NO se reinicia: el próximo cambio sigue en ${fmt(planned)} km.\nEl cambio queda guardado en el historial de aceite.\n\n¿Registrar?`
   :km<planned
   ?`CAMBIO ANTICIPADO a ${fmt(km)} km.\n\nSegún tu configuración, este cambio REINICIA el contador: el próximo cambio será a ${fmt(km+interval)} km.\n\n¿Registrar?`
   :`Este cambio (${fmt(km)} km) alcanza o supera el límite de ${fmt(planned)} km.\n\nSe cerrará el ciclo actual y el próximo cambio será a ${fmt(km+interval)} km.\n\n¿Registrar?`;
  if(!confirm(msg))throw Error('Registro cancelado');}
 const nextKm=Number(c?.plannedKm??v.oilNextKm??(Number(v.oilLastKm||0)+(Number(v.oilInterval)||5000)));
 return api('/maintenances',{method:'POST',body:JSON.stringify({...d,type:'Cambio de aceite',workKind:'Mantenimiento',nextKm})});
}
window.openVehicleDetail=id=>{const v=vehicle(id);if(!v)return;const detail=$('#vehicleDetail');const records=(DB.maintenances||[]).filter(m=>String(m.vehicleId)===String(id)&&/aceite/i.test(m.type||'')).sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));const st=oilStatus(v),cy=activeOilCycle(v);detail.innerHTML=`<div class="vehicle-detail-head"><div><span class="eyebrow">FICHA DE UNIDAD</span><h2>${esc(v.name)}</h2><p>${esc(v.plate||'Sin placa registrada')} · ${fmt(v.currentKm)} km actuales</p></div><div class="vehicle-detail-actions"><button class="btn btn-light" onclick="registerOil('${v.id}')">＋ Registrar revisión de aceite</button><button class="btn btn-light" onclick="closeVehicleDetail()">Cerrar ✕</button></div></div><div class="vehicle-detail-stats"><div><small>ESTADO DE ACEITE</small><b class="${st[1]}">${esc(st[0])}</b></div><div><small>PRÓXIMO CAMBIO</small><b>${fmt(cy?.plannedKm??v.oilNextKm??(Number(v.oilLastKm||0)+Number(v.oilInterval||DB.settings?.oilIntervalKm||5000)))} km</b></div><div><small>KILÓMETROS RESTANTES</small><b>${fmt(oilRemain(v))} km</b></div><div><small>REGISTROS</small><b>${records.length}</b></div></div><div class="vehicle-detail-history"><div class="panel-head"><div><h3>Historial de cambios de aceite</h3><p>Revisiones y servicios registrados para esta unidad.</p></div></div>${records.length?`<div class="oil-timeline">${records.map(m=>`<div class="oil-timeline-item"><span class="timeline-dot"></span><div><b>${dateFmt(m.date)}</b><p>${fmt(m.km)} km</p><small>${esc(m.status||'Realizado')} · ${esc(m.oilCycleAction||'Registro de aceite')}</small></div></div>`).join('')}</div>`:'<div class="empty">Todavía no hay cambios de aceite registrados para este vehículo.</div>'}</div>`;detail.hidden=false;detail.scrollIntoView({behavior:'smooth',block:'start'});};
window.closeVehicleDetail=()=>{const d=$('#vehicleDetail');if(d)d.hidden=true;};

function historyCategory(r){
 const k=`${r.kind||''} ${r.workKind||''}`.toLowerCase();
 if(k.includes('aceite')||k.includes('cambio')||k.includes('neumático')||k.includes('batería')||k.includes('filtro'))return 'Cambio';
 if(k.includes('repar')||k.includes('correctivo'))return 'Reparación';
 if(k.includes('revisión'))return 'Revisión';
 if(k.includes('documento'))return 'Documento';
 if(k.includes('observación')||k.includes('incidencia'))return 'Observación';
 if(k.includes('preventivo')||k.includes('mantenimiento'))return 'Mantenimiento';
 return 'Servicio';
}
function renderHistoryVehicleRecords(){
 const all=window.historyVehicleRecords||[],filter=$('#historyTechnicalType')?.value||'all',q=($('#historyTechnicalSearch')?.value||'').trim().toLowerCase();
 const filtered=all.filter(r=>(filter==='all'||historyCategory(r)===filter)&&(!q||`${r.kind} ${r.detail} ${r.status} ${r.searchText||''}`.toLowerCase().includes(q)));
 const list=$('#historyTechnicalRecords');
 const value=(v)=>v!==undefined&&v!==null&&String(v).trim()!==''?esc(String(v)):'—';
 const field=(label,v)=>v!==undefined&&v!==null&&String(v).trim()!==''?`<div class="tech-field"><span>${label}</span><b>${value(v)}</b></div>`:'';
 if(list)list.innerHTML=filtered.length?filtered.map(r=>{
  const d=r.raw||{},isReview=r.kind==='Revisión semanal',isObs=r.kind==='Observación / incidencia';
  const status=r.status||'Registrado',statusClass=/realizado|conforme|cerrad/i.test(status)?'is-good':/pendiente|atención/i.test(status)?'is-warn':/anulad|crític/i.test(status)?'is-bad':'';
  const mainDetail=d.description||d.text||r.detail||'Sin descripción registrada';
  const isDocument=r.kind==='Documento';
  const detailFields=isDocument
   ? field('Tipo de documento',d.type)+field('Número / referencia',d.number)+field('Fecha de emisión',d.issueDate?dateFmt(d.issueDate):null)+field('Fecha de vencimiento',d.expiryDate?dateFmt(d.expiryDate):null)+field('Estado',d.expiryDate?docState(d.expiryDate)[0]:'Sin vencimiento')+field('Aseguradora / entidad',d.insurer||d.issuer)+field('Notas',d.notes)
   : isReview
   ? field('Resultado',d.result||r.status)+field('Kilometraje',d.km!=null?fmt(d.km)+' km':null)+field('Observaciones',d.notes)
   : isObs
    ? field('Prioridad',d.priority)+field('Estado',d.status)+field('Kilometraje',d.km!=null?fmt(d.km)+' km':null)
    : field('Tipo de servicio',d.type||r.kind)+field('Categoría de trabajo',d.workKind||r.workKind)+field('Nombre del chofer',d.driverName)+field('Kilometraje registrado',d.km!=null?fmt(d.km)+' km':null)+field('Taller / proveedor',d.provider)+field('Mecánico / técnico responsable',d.technician)+field('Costo de mano de obra',d.laborCost!==undefined&&d.laborCost!==''?'S/ '+Number(d.laborCost).toFixed(2):null)+field('Costo de repuestos',d.partsCost!==undefined&&d.partsCost!==''?'S/ '+Number(d.partsCost).toFixed(2):null)+field('Costo total',(d.totalCost??d.cost)!==undefined&&(d.totalCost??d.cost)!==''?'S/ '+Number(d.totalCost??d.cost).toFixed(2):null)+field('Repuestos utilizados',d.parts)+field('Estado del servicio',d.status||status)+field('Acción del ciclo',d.oilCycleAction)+field('Próximo servicio',d.nextKm!=null?fmt(d.nextKm)+' km':null);
  return `<article class="tech-record-card">
   <div class="tech-record-top"><div class="tech-record-date"><span>FECHA DE REGISTRO</span><b>${dateFmt(r.date)}</b></div><div class="tech-record-heading"><span class="tech-kind">${esc(r.kind)}</span><span class="tech-status ${statusClass}">${value(status)}</span></div></div>
   <div class="tech-record-body"><div class="tech-description"><span class="tech-section-label">DETALLE DEL TRABAJO / REPORTE</span><p>${value(mainDetail)}</p></div>
    <div class="tech-fields">${detailFields}</div>
    ${d.notes&&!isReview?`<div class="tech-notes"><span>OBSERVACIONES ADICIONALES</span><p>${value(d.notes)}</p></div>`:''}
   </div>
  </article>`;
 }).join(''):'<div class="empty">No hay registros que coincidan con este filtro.</div>';
 const count=$('#historyTechnicalCount');if(count)count.textContent=`Mostrando ${filtered.length} de ${all.length} registros`;
}
function openHistoryVehicle(id){
 const v=vehicle(id);if(!v)return;
 const records=(DB.maintenances||[]).filter(m=>String(m.vehicleId)===String(id)&&(m.status||'Realizado')!=='Anulado').map(m=>({date:m.date,kind:/aceite/i.test(m.type||'')?'Cambio de aceite':(m.type||m.workKind||'Mantenimiento'),workKind:m.workKind||'',detail:[m.description,m.parts&&'Repuestos: '+m.parts,m.provider&&'Taller: '+m.provider,m.technician&&'Responsable: '+m.technician].filter(Boolean).join(' · '),km:m.km,status:m.status||'Realizado',raw:m,searchText:[m.type,m.driverName,m.laborCost,m.partsCost,m.cost,m.parts,m.provider,m.technician,m.workKind,m.oilCycleAction,m.nextKm,m.description,m.status].filter(Boolean).join(' ')}));
 (DB.weeklyReviews||[]).filter(r=>String(r.vehicleId)===String(id)).forEach(r=>records.push({date:r.date,kind:'Revisión semanal',detail:`Resultado: ${r.result||'—'}${r.notes?' · '+r.notes:''}`,km:r.km,status:r.result||'Registrada',raw:r,searchText:r.notes||''}));
 (DB.observations||[]).filter(o=>String(o.vehicleId)===String(id)).forEach(o=>records.push({date:o.date,kind:'Observación / incidencia',detail:o.text||'Sin detalle',km:o.km??null,status:o.status||o.priority||'Registrada',raw:o,searchText:o.priority||''}));
 (DB.documents||[]).filter(x=>String(x.vehicleId)===String(id)).forEach(x=>records.push({date:x.issueDate||(x.createdAt||'').slice(0,10),kind:'Documento',detail:`${x.type||'Documento'}${x.number?' · '+x.number:''}${x.expiryDate?' · vence '+dateFmt(x.expiryDate):' · sin vencimiento'}`,status:x.expiryDate?docState(x.expiryDate)[0]:'Registrado',raw:x,searchText:[x.type,x.number,x.insurer,x.issuer,x.notes,x.expiryDate].filter(Boolean).join(' ')}));
 records.sort((a,b)=>String(b.date||'').localeCompare(String(a.date||'')));window.historyVehicleRecords=records;
 $('#historyVehiclesView').hidden=true;const d=$('#historyVehicleDetail');d.hidden=false;
 const interventions=records.filter(x=>!['Revisión semanal','Observación / incidencia'].includes(x.kind)).length,reviews=records.length-interventions;
 d.innerHTML=`<div class="record-detail-head"><div><span class="eyebrow">HISTORIAL TÉCNICO</span><h2>${esc(v.name)}</h2><p>${esc(v.plate||'Sin placa')} · ${fmt(v.currentKm)} km actuales</p></div><button class="btn btn-light" onclick="closeHistoryVehicle()">← Volver a vehículos</button></div><div class="record-summary"><div><small>INTERVENCIONES</small><b>${interventions}</b></div><div><small>REVISIONES Y OBSERVACIONES</small><b>${reviews}</b></div><div><small>ÚLTIMO REGISTRO</small><b>${records[0]?dateFmt(records[0].date):'—'}</b></div></div><section class="panel" style="margin:18px 0;padding:18px"><div class="panel-head"><div><h3>Filtrar historial</h3><p>Consulta los trabajos realizados en esta unidad por categoría o palabra clave.</p></div></div><div style="display:flex;gap:12px;flex-wrap:wrap"><div class="field" style="flex:1;min-width:210px"><label for="historyTechnicalType">Tipo de intervención</label><select id="historyTechnicalType"><option value="all">Todos los registros</option><option value="Cambio">Cambios</option><option value="Mantenimiento">Mantenimientos</option><option value="Reparación">Reparaciones</option><option value="Revisión">Revisiones</option><option value="Observación">Observaciones / incidencias</option><option value="Documento">Documentos</option><option value="Servicio">Otros servicios</option></select></div><div class="field" style="flex:1;min-width:210px"><label for="historyTechnicalSearch">Buscar en el detalle</label><input id="historyTechnicalSearch" type="search" placeholder="Ej. aceite, frenos, batería..."></div></div><small id="historyTechnicalCount" style="display:block;margin-top:10px;color:var(--muted,#64748b)"></small></section><div id="historyTechnicalRecords" class="record-list"></div>`;
 $('#historyTechnicalType').addEventListener('change',renderHistoryVehicleRecords);$('#historyTechnicalSearch').addEventListener('input',renderHistoryVehicleRecords);renderHistoryVehicleRecords();window.scrollTo(0,0);
}
window.closeHistoryVehicle=()=>{$('#historyVehicleDetail').hidden=true;$('#historyVehiclesView').hidden=false;window.scrollTo(0,0)};
window.openDocumentVehicle=id=>{const v=vehicle(id);if(!v)return;const docs=DB.documents.filter(x=>String(x.vehicleId)===String(id)).sort((a,b)=>String(a.expiryDate||'').localeCompare(String(b.expiryDate||'')));$('#documentsVehiclesView').hidden=true;const d=$('#documentVehicleDetail');d.hidden=false;d.innerHTML=`<div class="record-detail-head"><div><span class="eyebrow">DOCUMENTOS DEL VEHÍCULO</span><h2>${esc(v.name)}</h2><p>${esc(v.plate||'Sin placa registrada')}</p></div><div><button class="btn btn-primary" onclick="registerDocumentForVehicle('${v.id}')">＋ Registrar documento</button> <button class="btn btn-light" onclick="closeDocumentVehicle()">← Volver a vehículos</button></div></div><div class="record-list">${docs.length?docs.map(x=>{const st=docState(x.expiryDate);return `<article class="document-item"><div><span class="pill ${st[1]}">${st[0]}</span><h3>${esc(x.type)}</h3><p>${esc(x.number||'Sin número / referencia')}</p><small>Emisión: ${dateFmt(x.issueDate)} · ${x.expiryDate?'Vencimiento: '+dateFmt(x.expiryDate):'Documento sin vencimiento'}</small>${x.insurer?`<p>Aseguradora: ${esc(x.insurer)}</p>`:''}${x.inspectionCenter?`<p>Centro de inspección: ${esc(x.inspectionCenter)}</p>`:''}${[['Titular',x.ownerName],['Oficina registral',x.registryOffice],['Partida registral',x.registryRecord],['Placa',x.plate],['Placa anterior',x.previousPlate],['VIN',x.vin],['Chasis / serie',x.chassis],['Motor',x.engine],['Marca',x.brand],['Modelo / versión',x.model],['Año',x.year],['Combustible',x.fuel],['Categoría',x.category],['Carrocería',x.body],['Color',x.color],['Asientos',x.seats],['Pasajeros',x.passengers],['Condición',x.condition],['Entidad emisora',x.issuer],['Entidad certificadora',x.certifyingEntity],['Chip / control de carga',x.chipCode||x.controlDevice],['Cilindro / tanque',x.cylinderSerial||x.tankSerial],['Sistema de gas',x.gasSystem],['Taller de conversión',x.conversionWorkshop],['Resultado',x.result],['Modalidad',x.authorizationType],['Ámbito / ruta',x.operationArea],['Cobertura',x.coverage],['Deducible',x.deductible]].filter(p=>p[1]!==undefined&&p[1]!==null&&p[1]!=='').map(p=>`<p>${p[0]}: ${esc(p[1])}</p>`).join('')}${x.notes?`<p>${esc(x.notes)}</p>`:''}</div><div><button class="action-btn" onclick="editDocument('${x.id}')">Editar</button> <button class="action-btn danger" onclick="deleteItem('documents','${x.id}')">Eliminar</button></div></article>`}).join(''):'<div class="empty">Este vehículo todavía no tiene documentos registrados.</div>'}</div>`;window.scrollTo(0,0)};
window.closeDocumentVehicle=()=>{$('#documentVehicleDetail').hidden=true;$('#documentsVehiclesView').hidden=false;window.scrollTo(0,0)};
window.registerDocumentForVehicle=id=>openDocumentModal(null,id);
function emptyRow(n,message='No hay registros para mostrar.'){return `<tr><td colspan="${n}" class="empty">${esc(message)}</td></tr>`}
function filteredVehicles(){let q=$('#vehicleSearch')?.value.toLowerCase()||'',f=$('#vehicleFilter')?.value||'all';return DB.vehicles.filter(v=>(f==='all'||(f==='active'?v.active:!v.active))&&`${v.name} ${v.plate}`.toLowerCase().includes(q))}
['vehicleSearch','vehicleFilter','historySearch','historyVehicle','historyKind','historyStatus','oilHistoryVehicle'].forEach(id=>$('#'+id)?.addEventListener('input',render));
function fields(items){return items.map(f=>`<div class="field ${f.full?'full':''}"><label>${f.label}${f.required?' *':''}</label>${f.type==='select'?`<select name="${f.name}" ${f.required?'required':''}>${f.options.map(o=>`<option value="${esc(o.value)}" ${String(o.value)===String(f.value)?'selected':''}>${esc(o.label)}</option>`).join('')}</select>`:f.type==='textarea'?`<textarea name="${f.name}" placeholder="${esc(f.placeholder||'')}">${esc(f.value??'')}</textarea>`:`<input name="${f.name}" type="${f.type||'text'}" value="${esc(f.value??'')}" placeholder="${esc(f.placeholder||'')}" ${f.required?'required':''} ${f.min!==undefined?`min="${f.min}"`:''} ${f.step?`step="${f.step}"`:''}>`}</div>`).join('')}
function vehicleOptions(){return DB.vehicles.map(v=>({value:v.id,label:vehicleLabel(v)}))}
function openModal(title,formFields,submit){$('#modalTitle').textContent=title;$('#modalFields').innerHTML=fields(formFields);$('#modal').hidden=false;$('#modalForm').onsubmit=async e=>{e.preventDefault();let data=Object.fromEntries(new FormData(e.target).entries());try{await submit(data);$('#modal').hidden=true;e.target.reset();await refresh();toast('Registro guardado correctamente')}catch(err){toast(err.message)}}}
function closeModal(){$('#modal').hidden=true}
$$('[data-close]').forEach(x=>x.addEventListener('click',closeModal));
$('#addVehicle').onclick=()=>openModal('Registrar vehículo',[
 {name:'name',label:'Nombre del vehículo',required:true},{name:'plate',label:'Placa'},
 {name:'currentKm',label:'Kilometraje actual',type:'number',min:0,required:true},
 {name:'oilLastKm',label:'Último cambio de aceite (km)',type:'number',min:0,value:0},
 {name:'oilLastDate',label:'Fecha del último cambio de aceite',type:'date'},
 {name:'oilInterval',label:'Intervalo de aceite (km)',type:'number',min:1,value:DB.settings?.oilIntervalKm||5000},
 {name:'notes',label:'Notas generales',type:'textarea',full:true}
],d=>api('/vehicles',{method:'POST',body:JSON.stringify(d)}));
window.editVehicle=id=>{let v=vehicle(id);openModal('Actualizar datos del vehículo',[
 {name:'name',label:'Nombre',value:v.name,required:true},{name:'plate',label:'Placa',value:v.plate},
 {name:'currentKm',label:'Kilometraje actual',type:'number',value:v.currentKm,min:0},
 {name:'notes',label:'Notas generales',type:'textarea',value:v.notes,full:true}
],d=>api('/vehicles/'+id,{method:'PUT',body:JSON.stringify({...d,active:v.active})}))};
window.configurePreventive=id=>{const v=vehicle(id);openModal('Programar chequeo preventivo · '+v.name,[
 {name:'preventiveLastDate',label:'Fecha de última revisión',type:'date',value:v.preventiveLastDate||today(),required:true},
 {name:'preventiveIntervalValue',label:'Frecuencia cada',type:'number',min:1,value:v.preventiveIntervalValue||1,required:true},
 {name:'preventiveIntervalUnit',label:'Unidad de tiempo',type:'select',value:v.preventiveIntervalUnit||'months',options:[['days','Días'],['weeks','Semanas'],['months','Meses'],['years','Años']].map(([value,label])=>({value,label}))}
],d=>api('/vehicles/'+id,{method:'PUT',body:JSON.stringify({...v,...d})}))};
$('#configurePreventive')?.addEventListener('click',()=>{const active=DB.vehicles.filter(v=>v.active);if(!active.length)return toast('Primero registra un vehículo');openModal('Configurar chequeo preventivo',[{name:'vehicleId',label:'Vehículo',type:'select',options:vehicleOptions(),required:true},{name:'preventiveLastDate',label:'Fecha de última revisión',type:'date',value:today(),required:true},{name:'preventiveIntervalValue',label:'Frecuencia cada',type:'number',min:1,value:1,required:true},{name:'preventiveIntervalUnit',label:'Unidad de tiempo',type:'select',value:'months',options:[['days','Días'],['weeks','Semanas'],['months','Meses'],['years','Años']].map(([value,label])=>({value,label}))}],async d=>{const v=vehicle(d.vehicleId);await api('/vehicles/'+v.id,{method:'PUT',body:JSON.stringify({...v,preventiveLastDate:d.preventiveLastDate,preventiveIntervalValue:d.preventiveIntervalValue,preventiveIntervalUnit:d.preventiveIntervalUnit})})})});
window.deleteVehicle=async id=>{const v=vehicle(id);if(!confirm(`¿Eliminar definitivamente ${v.name} y sus registros asociados?`))return;await api('/vehicles/'+id,{method:'DELETE'});await refresh();toast('Vehículo y registros asociados eliminados')};
window.toggleVehicle=async id=>{let v=vehicle(id);if(!confirm(`${v.active?'¿Desactivar':'¿Activar'} ${v.name}?`))return;await api('/vehicles/'+id,{method:'PUT',body:JSON.stringify({...v,active:!v.active})});await refresh();toast('Estado actualizado')};
window.registerOil=id=>{const v=vehicle(id);if(!v)return toast('Selecciona un vehículo registrado');openModal('Registrar revisión de aceite · '+v.name,[{name:'vehicleId',label:'Vehículo',type:'select',value:v.id,options:DB.vehicles.map(x=>({value:x.id,label:vehicleLabel(x)})),required:true},{name:'date',label:'Fecha que se revisó',type:'date',value:today(),required:true},{name:'km',label:'Kilometraje actual',type:'number',min:0,value:v.currentKm,required:true}],d=>{const selected=vehicle(d.vehicleId);if(!selected)throw Error('No se encontró el vehículo seleccionado');return submitOil(selected,{vehicleId:selected.id,date:d.date,km:d.km})})};
$('#quickOilBtn')?.addEventListener('click',()=>{const active=DB.vehicles.filter(v=>v.active);if(!active.length)return toast('Primero registra un vehículo en el módulo Vehículos');openModal('Registrar revisión de aceite',[{name:'vehicleId',label:'Vehículo',type:'select',options:active.map(v=>({value:v.id,label:vehicleLabel(v)})),required:true},{name:'date',label:'Fecha que se revisó',type:'date',value:today(),required:true},{name:'km',label:'Kilometraje actual',type:'number',min:0,required:true}],d=>{const v=vehicle(d.vehicleId);if(!v)throw Error('No se encontró el vehículo seleccionado');return submitOil(v,{vehicleId:v.id,date:d.date,km:d.km})})});
$('#oilReportBtn')?.addEventListener('click',()=>downloadAuthenticated('/api/export/excel','reporte-gestion-vehicular.xlsx').then(()=>toast('Reporte Excel descargado')).catch(e=>toast(e.message)));
$('#addHistory').onclick=()=>openModal('Registrar mantenimiento',[
 {name:'vehicleId',label:'Vehículo',type:'select',options:vehicleOptions(),required:true},
 {name:'type',label:'Tipo de servicio',type:'select',required:true,options:['Preventivo','Correctivo','Reparación','Neumáticos','Otro'].map(x=>({value:x,label:x}))},
 {name:'date',label:'Fecha del servicio',type:'date',value:today(),required:true},
 {name:'driverName',label:'Nombre del chofer'},
 {name:'provider',label:'Taller / proveedor'},
 {name:'technician',label:'Mecánico / técnico responsable'},
 {name:'laborCost',label:'Costo de mano de obra (S/)',type:'number',min:0,step:'0.01'},
 {name:'partsCost',label:'Costo de repuestos (S/)',type:'number',min:0,step:'0.01'},
 {name:'cost',label:'Costo total (S/)',type:'number',min:0,step:'0.01'},
 {name:'parts',label:'Repuestos utilizados'},
 {name:'status',label:'Estado',type:'select',options:['Pendiente','En proceso','Realizado'].map(x=>({value:x,label:x}))},
 {name:'description',label:'Detalle y observaciones',type:'textarea',full:true}
],d=>api('/maintenances',{method:'POST',body:JSON.stringify(d)}));
$('#dashAddMaintenance')?.addEventListener('click',()=>{go('history');$('#addHistory').click()});
window.annulHistory=async id=>{if(!confirm('¿Anular esta intervención? El registro permanecerá en el historial.'))return;await api('/maintenances/'+id,{method:'DELETE'});await refresh();toast('Intervención anulada; se conservó en el historial')};
$('#addDocument').onclick=()=>openDocumentModal();
const DOCUMENT_TYPES=[
 'SOAT','CAT','Ficha técnica','Revisión técnica','Seguro vehicular',
 'Tarjeta de propiedad','Permiso de circulación','Certificado anual GNV',
 'Certificado anual GLP','Certificado de conformidad de conversión',
 'Permiso de lunas polarizadas','Otro'
];
function documentFormFields(type,vehicleId,existing={}){
 const v=vehicle(vehicleId||existing.vehicleId)||{};
 const base=[
  {name:'vehicleId',label:'Vehículo',type:'select',options:vehicleOptions(),required:true,value:vehicleId||existing.vehicleId},
  {name:'type',label:'Tipo de documento',type:'select',required:true,value:type||existing.type,options:DOCUMENT_TYPES.map(x=>({value:x,label:x}))}
 ];
 const shared=[
  {name:'number',label:'Número de documento / certificado / póliza',value:existing.number,required:['SOAT','CAT','Revisión técnica','Certificado anual GNV','Certificado anual GLP'].includes(type)},
  {name:'issueDate',label:'Fecha de emisión / inspección',type:'date',value:existing.issueDate},
  {name:'expiryDate',label:'Fecha de vencimiento',type:'date',value:existing.expiryDate,required:['SOAT','CAT','Revisión técnica','Seguro vehicular','Permiso de circulación','Certificado anual GNV','Certificado anual GLP','Permiso de lunas polarizadas'].includes(type)}
 ];
 const detail={
  'SOAT':[
   {name:'insurer',label:'Compañía aseguradora',value:existing.insurer,required:true},
   {name:'coverage',label:'Cobertura / plan',value:existing.coverage}
  ],
  'CAT':[
   {name:'issuer',label:'Entidad emisora del CAT',value:existing.issuer,required:true},
   {name:'coverage',label:'Cobertura / ámbito',value:existing.coverage}
  ],
  'Ficha técnica':[
   {name:'vin',label:'Número VIN',value:existing.vin||v.vin},
   {name:'chassis',label:'Número de chasis / serie',value:existing.chassis||v.chassis},
   {name:'engine',label:'Número de motor',value:existing.engine||v.engine},
   {name:'brand',label:'Marca',value:existing.brand||v.brand},
   {name:'model',label:'Modelo / versión',value:existing.model||v.model},
   {name:'year',label:'Año de fabricación / modelo',type:'number',value:existing.year||v.year},
   {name:'fuel',label:'Combustible',value:existing.fuel||v.fuel},
   {name:'category',label:'Categoría vehicular',value:existing.category||v.category},
   {name:'body',label:'Carrocería',value:existing.body||v.body},
   {name:'color',label:'Color',value:existing.color||v.color},
   {name:'seats',label:'Número de asientos',type:'number',value:existing.seats||v.seats},
   {name:'axles',label:'Número de ejes',type:'number',value:existing.axles||v.axles}
  ],
  'Revisión técnica':[
   {name:'inspectionCenter',label:'Centro de inspección técnica (CITV)',value:existing.inspectionCenter,required:true},
   {name:'result',label:'Resultado de inspección',type:'select',value:existing.result||'Aprobado',options:['Aprobado','Observado','Desaprobado'].map(x=>({value:x,label:x}))},
   {name:'inspectionReport',label:'Número de informe (si corresponde)',value:existing.inspectionReport}
  ],
  'Seguro vehicular':[
   {name:'insurer',label:'Compañía aseguradora',value:existing.insurer},
   {name:'coverage',label:'Cobertura contratada',value:existing.coverage},
   {name:'deductible',label:'Deducible',value:existing.deductible}
  ],
  'Tarjeta de propiedad':[
   {name:'ownerName',label:'Titular / propietario registral',value:existing.ownerName},
   {name:'registryOffice',label:'Oficina / zona registral',value:existing.registryOffice},
   {name:'registryRecord',label:'Número de partida registral',value:existing.registryRecord},
   {name:'plate',label:'Placa actual',value:existing.plate||v.plate},
   {name:'previousPlate',label:'Placa anterior (si corresponde)',value:existing.previousPlate},
   {name:'vin',label:'Número VIN',value:existing.vin||v.vin},
   {name:'chassis',label:'Número de serie / chasis',value:existing.chassis||v.chassis},
   {name:'engine',label:'Número de motor',value:existing.engine||v.engine},
   {name:'brand',label:'Marca',value:existing.brand||v.brand},
   {name:'model',label:'Modelo / versión',value:existing.model||v.model},
   {name:'year',label:'Año de fabricación / modelo',type:'number',value:existing.year||v.year},
   {name:'fuel',label:'Combustible',value:existing.fuel||v.fuel},
   {name:'category',label:'Categoría / clase',value:existing.category||v.category},
   {name:'body',label:'Carrocería',value:existing.body||v.body},
   {name:'color',label:'Color',value:existing.color||v.color},
   {name:'seats',label:'Número de asientos',type:'number',value:existing.seats||v.seats},
   {name:'passengers',label:'Número de pasajeros',type:'number',value:existing.passengers||v.passengers},
   {name:'condition',label:'Condición del vehículo',type:'select',value:existing.condition||'',options:['','Original','Reacondicionado','Reparado'].map(x=>({value:x,label:x||'Seleccionar'}))}
  ],
  'Permiso de circulación':[
   {name:'issuer',label:'Entidad emisora',value:existing.issuer},
   {name:'authorizationType',label:'Tipo de autorización / modalidad',value:existing.authorizationType},
   {name:'operationArea',label:'Ámbito o ruta autorizada',value:existing.operationArea},
   {name:'serviceNumber',label:'Número de habilitación / tarjeta de circulación',value:existing.serviceNumber}
  ],
  'Certificado anual GNV':[
   {name:'certifyingEntity',label:'Entidad certificadora autorizada',value:existing.certifyingEntity,required:true},
   {name:'gasSystem',label:'Sistema de conbustible',type:'select',value:'GNV',options:[{value:'GNV',label:'GNV'}]},
   {name:'chipCode',label:'Código de chip de control de carga',value:existing.chipCode},
   {name:'cylinderSerial',label:'Número de serie del cilindro',value:existing.cylinderSerial},
   {name:'conversionDate',label:'Fecha de conversión / instalación',type:'date',value:existing.conversionDate}
  ],
  'Certificado anual GLP':[
   {name:'certifyingEntity',label:'Entidad certificadora autorizada',value:existing.certifyingEntity,required:true},
   {name:'gasSystem',label:'Sistema de combustible',type:'select',value:'GLP',options:[{value:'GLP',label:'GLP'}]},
   {name:'controlDevice',label:'Código del dispositivo de control de carga',value:existing.controlDevice},
   {name:'tankSerial',label:'Número de serie del tanque',value:existing.tankSerial},
   {name:'conversionDate',label:'Fecha de conversión / instalación',type:'date',value:existing.conversionDate}
  ],
  'Certificado de conformidad de conversión':[
   {name:'gasSystem',label:'Sistema de conversión',type:'select',value:existing.gasSystem||'GNV',options:['GNV','GLP'].map(x=>({value:x,label:x}))},
   {name:'certifyingEntity',label:'Entidad certificadora',value:existing.certifyingEntity},
   {name:'conversionWorkshop',label:'Taller de conversión autorizado',value:existing.conversionWorkshop},
   {name:'conversionDate',label:'Fecha de conversión',type:'date',value:existing.conversionDate}
  ],
  'Permiso de lunas polarizadas':[
   {name:'issuer',label:'Entidad emisora',value:existing.issuer},
   {name:'authorizationCode',label:'Código / número de autorización',value:existing.authorizationCode},
   {name:'vehicleUse',label:'Uso / condición autorizada',value:existing.vehicleUse}
  ],
  'Otro':[
   {name:'issuer',label:'Entidad emisora',value:existing.issuer},
   {name:'reference',label:'Referencia adicional',value:existing.reference}
  ]
 };
 return [...base,...shared,...(detail[type]||detail['Otro']),{name:'notes',label:'Observaciones',type:'textarea',full:true,value:existing.notes}];
}
function openDocumentModal(existing=null,vehicleId=null){
 const type=existing?.type||'SOAT';openModal(existing?'Editar documento':'Registrar documento',documentFormFields(type,vehicleId,existing||{}),data=>api('/documents'+(existing?'/'+existing.id:''),{method:existing?'PUT':'POST',body:JSON.stringify(data)}));
 const bindType=()=>{const sel=$('#modalFields select[name="type"]');if(!sel)return;sel.addEventListener('change',()=>{const values=Object.fromEntries(new FormData($('#modalForm')).entries());const selected=sel.value;$('#modalFields').innerHTML=fields(documentFormFields(selected,values.vehicleId,values));bindType();});};bindType();
}
$('#addObservation').onclick=()=>openObservationModal();
window.configureOilVehicle=id=>{const v=vehicle(id);if(!v)return;openModal('Configurar control de aceite · '+v.name,[
 {name:'currentKm',label:'Kilometraje actual del odómetro',type:'number',min:0,value:v.currentKm,required:true},
 {name:'oilLastKm',label:'Kilometraje del último cambio realizado',type:'number',min:0,value:activeOilCycle(v)?.startKm??v.oilLastKm??0,required:true},
 {name:'oilLastDate',label:'Fecha del último cambio',type:'date',value:activeOilCycle(v)?.startDate||v.oilLastDate||''},
 {name:'oilInterval',label:'Intervalo entre cambios (km)',type:'number',min:1,value:v.oilInterval||DB.settings?.oilIntervalKm||5000,required:true}
 ],d=>api('/vehicles/'+id,{method:'PUT',body:JSON.stringify({...v,...d})}))};
$('#oilSettingsForm')?.addEventListener('submit',async e=>{e.preventDefault();const f=e.currentTarget;const d=Object.fromEntries(new FormData(f).entries());const settings={earlyOilChangeRestartsCycle:!!f.elements.earlyOilChangeRestartsCycle?.checked,oilIntervalKm:Number(d.oilIntervalKm),greenMinKm:Number(d.greenMinKm),yellowMinKm:Number(d.yellowMinKm),orangeMinKm:Number(d.orangeMinKm)};if(!(settings.greenMinKm>settings.yellowMinKm&&settings.yellowMinKm>settings.orangeMinKm&&settings.orangeMinKm>=0)){toast('Los rangos deben cumplir: verde > amarillo > naranja ≥ 0');return}try{await api('/settings',{method:'PUT',body:JSON.stringify(settings)});f.dataset.loaded='';await refresh();toast('Configuración de aceite guardada')}catch(err){toast(err.message)}});
$('#addWeekly').onclick=()=>openModal('Registrar revisión semanal',[
 {name:'vehicleId',label:'Vehículo',type:'select',options:vehicleOptions(),required:true},
 {name:'date',label:'Fecha de revisión',type:'date',value:today(),required:true},
 {name:'km',label:'Kilometraje actual',type:'number',min:0,required:true},
 ...['tires','brakes','lights','fluids','cleaning','documents'].map((name,i)=>({name,label:['Neumáticos','Frenos','Luces','Niveles de aceite/agua','Limpieza general','Documentos'][i],type:'select',options:['Correcto','Deficiente','Pendiente'].map(x=>({value:x,label:x}))})),
 {name:'notes',label:'Observaciones / trabajos pendientes',type:'textarea',full:true}
],d=>api('/weekly-reviews',{method:'POST',body:JSON.stringify(d)}));
window.deleteWeekly=async id=>{if(!confirm('¿Eliminar esta revisión semanal?'))return;await api('/weekly-reviews/'+id,{method:'DELETE'});await refresh();toast('Revisión eliminada')};
window.deleteItem=async(type,id)=>{if(!confirm(type==='maintenances'?'¿Anular esta intervención? El registro se conservará en el historial.':'¿Eliminar este registro?'))return;await api('/'+type+'/'+id,{method:'DELETE'});await refresh();toast(type==='maintenances'?'Intervención anulada y conservada':'Registro eliminado')};
window.deleteObservation=async id=>{if(!confirm('¿Eliminar esta observación?'))return;await api('/observations/'+id,{method:'DELETE'});await refresh();toast('Observación eliminada')};
window.setObservation=async(id,status)=>{const o=DB.observations.find(x=>String(x.id)===String(id));const selected=o?.vehicleId;await api('/observations/'+id,{method:'PATCH',body:JSON.stringify({status})});await refresh();if(selected&&$('#observationVehicleDetail')&&!$('#observationVehicleDetail').hidden)openObservationVehicle(selected);toast(status==='Resuelto'?'Observación marcada como resuelta':'Estado actualizado')};
function commonMaintenanceFields(m={}){return [
 {name:'vehicleId',label:'Vehículo',type:'select',options:vehicleOptions(),required:true,value:m.vehicleId},
 {name:'type',label:'Tipo de servicio',type:'select',required:true,options:[...new Set(['Preventivo','Correctivo','Reparación','Neumáticos','Otro',...(m.type?[m.type]:[])])].map(x=>({value:x,label:x})),value:m.type},
 {name:'date',label:'Fecha del servicio',type:'date',value:m.date||today(),required:true},
{name:'driverName',label:'Nombre del chofer',value:m.driverName},{name:'provider',label:'Taller / proveedor',value:m.provider},{name:'technician',label:'Mecánico / técnico responsable',value:m.technician},{name:'laborCost',label:'Mano de obra (S/)',type:'number',min:0,step:'0.01',value:m.laborCost},{name:'partsCost',label:'Repuestos (S/)',type:'number',min:0,step:'0.01',value:m.partsCost},{name:'cost',label:'Costo total (S/)',type:'number',min:0,step:'0.01',value:m.totalCost??m.cost},{name:'parts',label:'Repuestos',value:m.parts},{name:'status',label:'Estado',type:'select',options:['Pendiente','En proceso','Realizado','Anulado'].map(x=>({value:x,label:x})),value:m.status||'Realizado'},{name:'description',label:'Detalle del trabajo / observaciones',type:'textarea',value:m.description,full:true}
]}
window.editMaintenance=id=>{const m=DB.maintenances.find(x=>String(x.id)===String(id));openModal('Editar mantenimiento',commonMaintenanceFields(m),d=>api('/maintenances/'+id,{method:'PUT',body:JSON.stringify(d)}))};
window.editDocument=id=>{const d=DB.documents.find(x=>String(x.id)===String(id));if(d)openDocumentModal(d)};
window.editObservation=id=>{const o=DB.observations.find(x=>String(x.id)===String(id));openModal('Editar observación',[
 {name:'vehicleId',label:'Vehículo',type:'select',options:vehicleOptions(),required:true,value:o.vehicleId},{name:'date',label:'Fecha',type:'date',value:o.date,required:true},
 {name:'priority',label:'Prioridad',type:'select',options:['Baja','Media','Alta'].map(x=>({value:x,label:x})),value:o.priority},{name:'text',label:'Observación',type:'textarea',value:o.text,full:true,required:true}
],data=>api('/observations/'+id,{method:'PUT',body:JSON.stringify({...data,status:o.status})}))};
window.editWeekly=id=>{const r=DB.weeklyReviews.find(x=>String(x.id)===String(id));openModal('Editar revisión semanal',[
 {name:'vehicleId',label:'Vehículo',type:'select',options:vehicleOptions(),required:true,value:r.vehicleId},{name:'date',label:'Fecha',type:'date',value:r.date,required:true},{name:'km',label:'Kilometraje',type:'number',min:0,value:r.km,required:true},
 ...['tires','brakes','lights','fluids','cleaning','documents'].map((name,i)=>({name,label:['Neumáticos','Frenos','Luces','Niveles de aceite/agua','Limpieza general','Documentos'][i],type:'select',value:r[name],options:['Correcto','Deficiente','Pendiente'].map(x=>({value:x,label:x}))})),
 {name:'notes',label:'Observaciones',type:'textarea',value:r.notes,full:true}
],data=>api('/weekly-reviews/'+id,{method:'PUT',body:JSON.stringify(data)}))};
function renderDashboardVehicleSearch(){
 const input=$('#dashboardVehicleSearch'),box=$('#dashboardVehicleResults');if(!input||!box)return;
 const q=input.value.trim().toLocaleLowerCase('es');
 if(!q){box.hidden=true;box.innerHTML='';return;}
 const matches=(DB.vehicles||[]).filter(v=>`${v.plate||''} ${v.name||''} ${v.brand||''} ${v.model||''}`.toLocaleLowerCase('es').includes(q)).slice(0,8);
 box.hidden=false;
 box.innerHTML=matches.length?matches.map(v=>`<button type="button" class="dashboard-search-result" data-vehicle-id="${esc(v.id)}"><span><b>${esc(v.name||'Vehículo')}</b><small>${esc(v.plate||'Sin placa')} · ${v.active?'Activo':'Inactivo'}</small></span><strong>Ver expediente →</strong></button>`).join(''):'<div class="dashboard-search-empty">No se encontraron vehículos con ese nombre o placa.</div>';
 box.querySelectorAll('[data-vehicle-id]').forEach(btn=>btn.addEventListener('click',()=>{const id=btn.dataset.vehicleId;input.value='';box.hidden=true;box.innerHTML='';showPage('history');openHistoryVehicle(id);}));
}
$('#dashboardVehicleSearch')?.addEventListener('input',renderDashboardVehicleSearch);
document.addEventListener('click',e=>{if(!e.target.closest('.dashboard-search')){const box=$('#dashboardVehicleResults');if(box)box.hidden=true;}});

async function refresh(){DB=await api('/data');DB.weeklyReviews=DB.weeklyReviews||[];DB.oilCycles=DB.oilCycles||[];DB.maintenanceAudit=DB.maintenanceAudit||[];DB.driverNotifications=DB.driverNotifications||[];render()}
async function initializeApp(){
 try{
  await refresh();
  console.log('Sistema iniciado correctamente');
 }catch(error){
  console.error('Error al cargar el sistema:',error);
  toast(error.message);
 }
}

initializeApp();

setInterval(()=>{
 if(!document.hidden){
  refresh().catch(error=>console.error(error));
 }
},30000);
// ==========================================
// NOTIFICACIONES PUSH - MARTÍNEZ VEHICULAR
// ==========================================

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = atob(base64);
  return Uint8Array.from(
    [...rawData].map(char => char.charCodeAt(0))
  );
}

async function activarNotificaciones() {
  const button = document.getElementById('enableNotifications');
  const originalText = button?.textContent || '🔔 Activar notificaciones';

  try {
    if (button) {
      button.disabled = true;
      button.textContent = 'Activando...';
    }

    if (!window.isSecureContext) {
      throw new Error('Las notificaciones requieren una conexión segura HTTPS.');
    }

    if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
      throw new Error('Tu navegador no admite notificaciones push.');
    }

    if (!('Notification' in window)) {
      throw new Error('Este navegador no admite notificaciones.');
    }

    const permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      throw new Error('Debes permitir las notificaciones en la configuración del navegador.');
    }

    // Obtener la clave pública antes de crear la suscripción.
    const keyResponse = await fetch(`${API_BASE}/api/push/public-key`);
    const keyData = await keyResponse.json();
    if (!keyResponse.ok || !keyData.publicKey) {
      throw new Error(keyData.error || 'No se pudo obtener la clave pública.');
    }

    // Registrar el Service Worker y esperar a que exista uno ACTIVO.
    await navigator.serviceWorker.register('/service-worker.js', { scope: '/' });
    const registration = await navigator.serviceWorker.ready;

    if (!registration || !registration.active) {
      throw new Error('El servicio de notificaciones todavía no está activo. Actualiza la página e inténtalo nuevamente.');
    }

    let subscription = await registration.pushManager.getSubscription();
    if (!subscription) {
      subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(keyData.publicKey)
      });
    }

    const response = await fetch(`${API_BASE}/api/push/subscribe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        subscription: subscription.toJSON(),
        responsibleName: 'Administrador'
      })
    });

    const result = await response.json();
    if (!response.ok) {
      throw new Error(result.error || 'No se pudo registrar este dispositivo.');
    }

    if (button) button.textContent = '🔔 Notificaciones activadas';
    alert(result.message || '¡Notificaciones activadas correctamente!');

  } catch (error) {
    console.error('Error al activar notificaciones:', error);
    alert(error.message || 'Ocurrió un error al activar las notificaciones.');
    if (button) button.textContent = originalText;
  } finally {
    if (button) button.disabled = false;
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const button = document.getElementById('enableNotifications');

  if (button) {
    button.addEventListener('click', activarNotificaciones);
  }
});

// Muestra la versión en la barra lateral y avisa si el servidor no está actualizado.
document.addEventListener('DOMContentLoaded', async () => {
  const el = document.getElementById('sideVersion');
  if (!el) return;
  const screen = '1.6.0';
  el.textContent = `v${screen}`;
  try {
    const r = await fetch((window.API_BASE_URL || '').replace(/\/$/, '') + '/api/health');
    const j = await r.json();
    if (j.version !== screen) el.textContent = `v${screen} · ⚠ servidor ${j.version || 'anterior'}`;
  } catch {
    el.textContent = `v${screen} · ⚠ servidor sin respuesta`;
  }
});

$('#expenseMonth')?.addEventListener('change',renderOperations);
$('#operationsRefresh')?.addEventListener('click',()=>{renderOperations();toast('Vista operativa actualizada')});


// CAMPANA: avisos persistentes de reportes enviados por los choferes.
function renderDriverNotifications(){
 const all=DB.driverNotifications||[];
 const unread=all.filter(n=>!n.read);
 const count=$('#notificationCount'), items=$('#notificationItems');
 if(count){count.textContent=unread.length>99?'99+':String(unread.length);count.hidden=!unread.length;}
 if(items){
  items.innerHTML=all.length?all.slice(0,30).map(n=>`<button type="button" class="notification-item ${n.read?'is-read':'is-unread'}" data-notification-id="${esc(n.id)}" data-vehicle-id="${esc(n.vehicleId)}"><span class="notification-item-dot"></span><span class="notification-item-copy"><b>${esc(n.title||'Nueva observación')}</b><small>${esc(n.body||'Un chofer registró una observación.')}</small><time>${new Date(n.createdAt).toLocaleString('es-PE',{dateStyle:'short',timeStyle:'short'})}</time></span></button>`).join(''):'<div class="notification-empty">Todavía no hay reportes de choferes.</div>';
 }
}
$('#notificationBell')?.addEventListener('click',()=>{
 const panel=$('#notificationPanel'),open=panel.hidden;
 panel.hidden=!open;$('#notificationBell').setAttribute('aria-expanded',String(open));
});
document.addEventListener('click',e=>{
 if(!e.target.closest('.notification-wrap')){
  const panel=$('#notificationPanel');if(panel)panel.hidden=true;
  $('#notificationBell')?.setAttribute('aria-expanded','false');
 }
});
$('#notificationItems')?.addEventListener('click',async e=>{
 const btn=e.target.closest('[data-notification-id]');if(!btn)return;
 const id=btn.dataset.notificationId,vehicleId=btn.dataset.vehicleId;
 try{await api('/driver-notifications/'+encodeURIComponent(id)+'/read',{method:'PATCH'});}catch(err){console.error(err);}
 await refresh();
 $('#notificationPanel').hidden=true;$('#notificationBell')?.setAttribute('aria-expanded','false');
 if(vehicleId){showPage('observations');openObservationVehicle(vehicleId);}
});
$('#markAllNotifications')?.addEventListener('click',async()=>{
 try{await api('/driver-notifications/read-all',{method:'PATCH'});await refresh();toast('Notificaciones marcadas como leídas');}
 catch(err){toast(err.message);}
});
$('#copyDriverFormLink')?.addEventListener('click',async()=>{
 const url=window.location.origin+'/chofer.html';
 try{await navigator.clipboard.writeText(url);toast('Enlace del formulario copiado. Compártelo con los choferes.');}
 catch{prompt('Copia este enlace y compártelo con los choferes:',url);}
});
