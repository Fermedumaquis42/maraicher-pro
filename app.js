const STORE='maraicherPro_v1';
const SUPABASE_URL='https://bcbvxratyerhijwbswev.supabase.co';
const SUPABASE_KEY='sb_publishable_RoifVpoqi8NqGZQZrvUduQ_e0GG1qu-';
const supabaseClient=window.supabase.createClient(SUPABASE_URL,SUPABASE_KEY);
let currentUser=null;
const SYNCED=STORE+'_synced'; // '1' = cet appareil est à jour avec le cloud

let db=JSON.parse(localStorage.getItem(STORE)||'{"plots":[{"id":"serres","name":"Serres","type":"Serre","area":"1 300 m²","notes":"Surface totale déclarée"}],"crops":[],"tasks":[],"notes":[]}');
let currentTab='home',detailRef=null,currentFilter='Toutes';

const $=s=>document.querySelector(s);
const homeMarkup=document.querySelector('main').innerHTML;

const save=()=>{
  localStorage.setItem(STORE,JSON.stringify(db));
  localStorage.setItem(SYNCED,'0');
  if(currentUser) syncToCloud().catch(showCloudError);
};

function showCloudError(err){
  console.error('Erreur cloud :',err);
  $('#authStatus').textContent='Synchronisation impossible : '+(err.message||err)+' (code '+(err.code||'?')+')';
}

async function syncToCloud(){
  if(!currentUser)return;
  const {error}=await supabaseClient
    .from('maraicher_data')
    .upsert({
      user_id:currentUser.id,
      data:db,
      updated_at:new Date().toISOString()
    });
  if(error)throw error;
  localStorage.setItem(SYNCED,'1');
}

async function loadFromCloud(){
  const {data,error}=await supabaseClient
    .from('maraicher_data')
    .select('data')
    .eq('user_id',currentUser.id)
    .maybeSingle();

  if(error){
console.error('Erreur chargement cloud :', JSON.stringify(error));
    throw error;
  }

  const cloudData=data?.data;
  const cloudHasData=cloudData&&(
    (cloudData.plots?.length||0)>0||
    (cloudData.crops?.length||0)>0||
    (cloudData.tasks?.length||0)>0||
    (cloudData.notes?.length||0)>0
  );

  const localHasData=
    db.plots.length>0||db.crops.length>0||
    db.tasks.length>0||db.notes.length>0;

  if(cloudHasData){
    if(localStorage.getItem(SYNCED)==='1'||confirm('Des données existent dans le cloud. OK : les charger sur cet appareil. Annuler : remplacer le cloud par les données de cet appareil.')){
      db={
        fin:cloudData.fin,
        plan:cloudData.plan,
        plots:Array.isArray(cloudData.plots)?cloudData.plots:[],
        crops:Array.isArray(cloudData.crops)?cloudData.crops:[],
        tasks:Array.isArray(cloudData.tasks)?cloudData.tasks:[],
        notes:Array.isArray(cloudData.notes)?cloudData.notes:[]
      };
      localStorage.setItem(STORE,JSON.stringify(db));
      localStorage.setItem(SYNCED,'1');
      render();
    }else{
      await syncToCloud();
    }
  }else if(localHasData){
    await syncToCloud();
  }else{
    await syncToCloud();
  }
}

async function login(){
  const email=$('#loginEmail').value;
  const password=$('#loginPassword').value;
  const status=$('#authStatus');
  status.textContent='Connexion...';

  const {data,error}=await supabaseClient.auth.signInWithPassword({email,password});

  if(error){
    status.textContent='Erreur : '+error.message;
    return;
  }

  await connect(data.user);
}

async function connect(user){
  currentUser=user;
  $('#loginBtn').hidden=true;
  $('#logoutBtn').hidden=false;
  try{
    await loadFromCloud();
    $('#authStatus').textContent='Connecté et synchronisé';
  }catch(err){
    showCloudError(err);
  }
}

$('#loginBtn').onclick=login;

$('#logoutBtn').onclick=async()=>{
  await supabaseClient.auth.signOut();
  currentUser=null;
  comptes=null;comptesDe=null;
  if(currentTab==='finance')setTimeout(renderFinance);
  localStorage.removeItem(SYNCED);
  $('#loginBtn').hidden=false;
  $('#logoutBtn').hidden=true;
  $('#authStatus').textContent='Déconnecté';
};

const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const today=()=>new Date().toISOString().slice(0,10);

function setTab(tab){
  currentTab=tab;
  document.querySelectorAll('.nav-item').forEach(b=>b.classList.toggle('active',b.dataset.tab===tab));
  render();
}

document.addEventListener('click',e=>{
  const b=e.target.closest('[data-tab]');
  if(b)setTab(b.dataset.tab);
});

function shell(title,sub,content){
  $('main').innerHTML=`<div class="section-heading"><div><p class="eyebrow">MARAÎCHER PRO</p><h1 class="page-title">${title}</h1><p class="page-sub">${sub}</p></div></div>${content}`;
}

function empty(msg){return `<div class="task-preview empty-state">${msg}</div>`}

// Plan de culture des serres, repris du fichier PLAN_DE_CULTURE_2027
const PLAN_BASE=[{"serre":"Tunnel 1","cols":["N-1","Culture 1","Culture 2","Culture 3","N+1"],"rows":[["1",[["COURGETTES","S34","S39"],["MACHES","S48","S02"],["POIVRONS","S12","","Sprinter, Fiesta"],["","",""],["","",""]]],["2",[["COURGETTES","S34","S39"],["MACHES","S48","S02"],["POIVRONS","S12","","Sprinter, Fiesta"],["","",""],["","",""]]],["3",[["","",""],["MACHES","S46","S50"],["AUBERGINES","S12","","Clara, Shakira"],["","",""],["","",""]]],["4",[["","",""],["MACHES","S46","S50"],["AUBERGINES","S12","","Clara, Shakira"],["","",""],["","",""]]]]},{"serre":"Tunnel 24","cols":["N-1","Culture 1","Culture 2","Culture 3","N+1","N+1"],"rows":[["1",[["CHX FLEUR","S41","S08"],["","",""],["HARICOTS","S14","S22"],["COURGETTES","S30",""],["","",""],["","",""]]],["2",[["CHX FLEUR","S41","S08"],["","",""],["HARICOTS","S14","S21"],["COURGETTES","S30",""],["","",""],["","",""]]],["3",[["CHX RAVE BLC","S41","S48"],["BETTERAVES","S04","S14","Alvro Mono"],["HARICOTS","S18","S26"],["BLETTES","S34",""],["","",""],["","",""]]],["4",[["CHX PAK CHOI","S41","S48"],["SALADES","S04","S12","Boussole"],["RADIS","S16","S20"],["HARICOTS","S24",""],["","",""],["","",""]]],["5",[["EPINARDS","S41","S46"],["","",""],["CONCOMBRES","S16","S24"],["SALADES","S34",""],["","",""],["","",""]]],["6",[["EPINARDS","S41","S46"],["","",""],["CONCOMBRES","S16","S23"],["PET SAI","S34",""],["","",""],["","",""]]]]},{"serre":"Tunnel 18M","cols":["N-1","Culture 1","Culture 2","Culture 3","Culture 4","N+1"],"rows":[["1",[["MACHE","S46","S50"],["CAROTTES","S02","S18"],["","",""],["BROCOLIS","S32",""],["","",""],["","",""]]],["2",[["MACHE","S46","S50"],["CAROTTES","S02","S18"],["","",""],["BROCOLIS","S32",""],["","",""],["","",""]]],["3",[["MACHE","S44","S47"],["","",""],["MELON","S16","S27"],["CHX FLEUR","S32",""],["","",""],["","",""]]],["4",[["MACHE","S44","S48"],["SALADES","S08","S14","Crisalis"],["MELON","S16","S27"],["CHX FLEUR","S32",""],["","",""],["","",""]]],["5",[["SALADES","S40","S48"],["BLETTES","S02","S10","Berac"],["MELON","S18",""],["COURGETTES","S32",""],["","",""],["","",""]]],["6",[["BLETTES","S40","S46"],["","",""],["HARICOTS","S12","S20"],["COURGETTES","S32",""],["","",""],["","",""]]]]},{"serre":"Tunnel 21","cols":["N-1","Culture 1","Culture 2","Culture 3","Culture 4","N+1"],"rows":[["1",[["SALADES","S38","S45"],["CHX FLEUR","S04","S16","Flamenco"],["HARICOTS","S20","S28"],["EPINARDS","S38",""],["","",""],["","",""]]],["2",[["CHX PET SAI","S36","S44"],["CHX FLEUR","S04","S16","Flamenco"],["HARICOTS","S20","S28"],["EPINARDS","S38",""],["TOMATES","",""],["","",""]]],["3",[["BLETTES","S34","S39"],["BROCOLIS","S04","S16","Malibu"],["RADIS","S20","S24"],["EPINARDS","S38",""],["","",""],["","",""]]],["4",[["MACHE","S44","S46"],["BROCOLIS","S04","S16","Malibu"],["","S20",""],["EPINARDS","S38",""],["","",""],["","",""]]],["5",[["MACHE","S44","S46"],["CHX RAVE","S04","S16","Korist"],["SALADES","S18","S22"],["EPINARDS","S38",""],["","",""],["","",""]]],["6",[["OIGNONS BLANCS","S30","S42"],["NAVETS","S04","S12","Audric"],["SALADES","S14","S18","Crisalis"],["EPINARDS","S38",""],["","",""],["","",""]]]]},{"serre":"Tunnel 2","cols":["N-1","Culture 1","Culture 2","Culture 3","N+1","N+1"],"rows":[["1",[["","",""],["","",""],["","",""],["","",""],["","",""],["","",""]]],["2",[["","",""],["","",""],["","",""],["","",""],["","",""],["","",""]]],["3",[["","",""],["","",""],["","",""],["","",""],["","",""],["","",""]]],["4",[["","",""],["","",""],["","",""],["","",""],["","",""],["","",""]]]]},{"serre":"Tunnel 25","cols":["N-1","Culture 1","Culture 2","Culture 3","Culture 4"],"rows":[["1",[["","",""],["PDT","S04","S16"],["SALADES","S20","S24"],["","",""],["","",""]]],["2",[["","",""],["PDT","S04","S18"],["CHX RAVE","S18","S26"],["","",""],["","",""]]],["3",[["","",""],["PDT","S04","S18"],["","",""],["","",""],["","",""]]],["4",[["","",""],["FENOUIL","S08","S18","Solaris"],["HARICOTS","S28","S36"],["","",""],["","",""]]],["5",[["","",""],["AIL","S49","S24"],["HARICOTS","S28","S36"],["","",""],["","",""]]],["6",[["","",""],["POIS","S01","S18"],["","S24",""],["","",""],["","",""]]],["7",[["","",""],["POIS","S01","S18"],["","S24",""],["","",""],["","",""]]]]},{"serre":"Tunnel 3","cols":["N-1","Culture 1","Culture 2","Culture 3","N+1"],"rows":[["1",[["FLAMENCO","S34","S46"],["MACHES","S04","","Baron"],["COURGETTES","S12","","Maveric"],["","",""],["","",""]]],["2",[["FLAMENCO","S34","S46"],["MACHES","S04","","Baron"],["COURGETTES","S12","","Maveric"],["","",""],["","",""]]],["3",[["BELSTAR","S34","S46"],["MACHES","S06","","Gala"],["COURGETTES","S12","","Maveric"],["","",""],["","",""]]],["4",[["BELSTAR","S34","S46"],["MACHES","S06","","Gala"],["COURGETTES","S12","","Maveric"],["","",""],["","",""]]]]},{"serre":"Tunnel 26","cols":["N-1","Culture 1","Culture 2","Culture 3"],"rows":[["1",[["EPINARDS","S38",""],["TOMATES","S12","","Diamandia, Beorange, Marmalysa, Gordal, Marnero, Supersteack"],["CAROTTES","S40",""],["","",""]]],["2",[["EPINARDS","S38",""],["TOMATES","S12","","Diamandia, Beorange, Marmalysa, Gordal, Marnero, Supersteack"],["CAROTTES","S40",""],["","",""]]],["3",[["EPINARDS","S38",""],["TOMATES","S12","","Diamandia, Beorange, Marmalysa, Gordal, Marnero, Supersteack"],["RADIS BLANC","S40",""],["","",""]]],["4",[["EPINARDS","S38",""],["TOMATES","S12","","Diamandia, Beorange, Marmalysa, Gordal, Marnero, Supersteack"],["AIL","S44",""],["","",""]]],["5",[["EPINARDS","S38",""],["TOMATES","S12","","Diamandia, Beorange, Marmalysa, Gordal, Marnero, Supersteack"],["AIL","S44",""],["","",""]]],["6",[["EPINARDS","S38",""],["TOMATES","S12","","Diamandia, Beorange, Marmalysa, Gordal, Marnero, Supersteack"],["POIS","S44",""],["","",""]]],["7",[["EPINARDS","S38",""],["TOMATES","S12","","Diamandia, Beorange, Marmalysa, Gordal, Marnero, Supersteack"],["POIS","S44",""],["","",""]]]]}];

// Tunnels figés : affichage fixe, sans modification
const FIGES={'Tunnel 2':'FRAISES'};

function renderPlan(){
  const plan=(db.plan||PLAN_BASE).map(s=>FIGES[s.serre]?{...s,rows:s.rows.map(([p,groups])=>[p,groups.map((g,k)=>[s.cols[k].startsWith('Culture')?FIGES[s.serre]:'','',''])])}:s);
  const cell='border:1px solid #dfe6de;padding:10px 12px;white-space:nowrap;';
  shell('Plan de culture','Serres 2027. Faites glisser le tableau vers la droite ; touchez une case pour voir la variété et ajouter une note.',
    '<div style="display:flex;gap:8px"><button class="primary-btn add-btn" id="voirParcelles">🗺️ Plan des jardins</button><button class="primary-btn add-btn" id="voirCultures">🥬 Mes cultures</button></div>'+plan.map((s,i)=>`<div class="section"><h2>${esc(s.serre)}${FIGES[s.serre]?' 🔒':''}</h2><div style="overflow-x:auto;background:#fff"><table style="border-collapse:collapse;width:100%;font-size:13px">
<tr style="background:#eef4e9"><th rowspan="2" style="${cell}position:sticky;left:0;background:#eef4e9">Planche</th>${s.cols.map(c=>`<th colspan="3" style="${cell}">${esc(c)}</th>`).join('')}</tr>
<tr style="background:#eef4e9">${s.cols.map(()=>`<th style="${cell}">Culture</th><th style="${cell}">Semis / plant</th><th style="${cell}">Récolte</th>`).join('')}</tr>
${s.rows.map(([p,groups],j)=>`<tr><th style="${cell}position:sticky;left:0;background:#fff">${esc(p)}</th>${groups.map((g,k)=>g.slice(0,3).map((x,n)=>`<td ${FIGES[s.serre]?'':`data-cell="${i},${j},${k},${n}"`} style="${cell}min-width:${n?70:160}px;cursor:${FIGES[s.serre]?'default':'pointer'};${n?'':'font-weight:700;'}">${esc(x)}</td>`).join('')).join('')}</tr>`).join('')}
</table></div></div>`).join(''));
  $('#voirParcelles').onclick=()=>document.querySelector('.bottom-nav [data-tab="plots"]').click();
  $('#voirCultures').onclick=()=>document.querySelector('.bottom-nav [data-tab="crops"]').click();
  document.querySelectorAll('[data-cell]').forEach(td=>td.onclick=()=>openPlanCell(...td.dataset.cell.split(',').slice(0,3).map(Number)));
}

// Fiche d'une case : culture, dates, variété et note
function openPlanCell(i,j,k){
  const row=(db.plan||PLAN_BASE)[i].rows[j];
  const g=row[1][k];
  const variety=g[3]??PLAN_BASE[i]?.rows[j]?.[1][k]?.[3]??'';
  const values=[g[0],g[1],g[2],variety,g[4]||''];
  const labels=['Culture','Semaine de semis / plantation','Semaine de récolte','Variété','Note'];
  const d=document.createElement('dialog');
  d.innerHTML=`<div class="dialog-head"><div><p class="eyebrow">${esc((db.plan||PLAN_BASE)[i].serre)} · PLANCHE ${esc(row[0])}</p><h2>${esc(g[0]||'Case vide')}</h2></div></div>`
    +labels.map((l,n)=>`<div class="field"><label>${l}</label>${n===4?'<textarea></textarea>':'<input>'}</div>`).join('')
    +'<div class="form-actions"><button type="button" class="secondary-btn">Fermer</button><button type="button" class="primary-btn">Enregistrer</button></div>';
  document.body.appendChild(d);
  const inputs=d.querySelectorAll('input,textarea');
  inputs.forEach((el,n)=>el.value=values[n]);
  d.onclose=()=>d.remove();
  d.querySelector('.secondary-btn').onclick=()=>d.close();
  d.querySelector('.primary-btn').onclick=()=>{
    db.plan=db.plan||JSON.parse(JSON.stringify(PLAN_BASE));
    db.plan[i].rows[j][1][k]=[...inputs].map(el=>el.value.trim());
    save();
    d.close();
    render();
  };
  d.showModal();
}

function render(){
  $('main').style.maxWidth=currentTab==='plan'||currentTab==='plots'||currentTab==='agenda'||currentTab==='finance'?'none':'';
  if(currentTab==='home'){renderHome();return;}
  if(currentTab==='plots')renderPlots();
  if(currentTab==='crops')renderCrops();
  if(currentTab==='tasks')renderTasks();
  if(currentTab==='advisor')renderAdvisor();
  if(currentTab==='plan')renderPlan();
  if(currentTab==='agenda')renderAgenda();
  if(currentTab==='finance')renderFinance();
}

function renderHome(){
  queueMicrotask(apercuSemaine);
  $('main').style.maxWidth='';
  $('main').innerHTML=homeMarkup;
  const upcoming=db.tasks.filter(t=>!t.done&&!estLivraison(t)).sort((a,b)=>(a.date||'').localeCompare(b.date||'')).slice(0,3);
  $('#todayTasks').innerHTML=upcoming.length?upcoming.map(t=>`<div class="list-card" data-open="tasks" data-id="${t.id}"><div><b>${esc(t.title)}</b><small>${esc(t.crop||'Culture à préciser')} · ${esc(t.plot||'Parcelle à préciser')}</small></div><span class="task-date">${t.date?new Date(t.date+'T12:00:00').toLocaleDateString('fr-FR',{day:'2-digit',month:'short'}):'À dater'}</span></div>`).join(''):'Aucun travail planifié pour le moment.<br>Ajoute tes premières interventions.';
  document.querySelectorAll('[data-open]').forEach(el=>el.onclick=()=>{
    setTab(el.dataset.open);
    openDetail('tasks',el.dataset.id);
  });
}

const ABRIS=['Serre','Tunnel','Pépinière'];

// Comprend « 1 300 m² », « 160m2 », « 0,5 ha »
function surface(p){
  const t=String(p.area??'').replace(/\s/g,'').replace(',','.');
  const n=parseFloat(t);
  if(!Number.isFinite(n))return 0;
  return /ha/i.test(t)?n*10000:n;
}
const totalSurface=list=>list.reduce((sum,p)=>sum+surface(p),0).toLocaleString('fr-FR')+' m²';

function plotSection(title,list,vide){
  return `<div class="section"><div class="section-heading"><h2>${title}</h2><small>${list.length} · ${totalSurface(list)}</small></div>${list.map(p=>card(p.name,p.area||'Surface non renseignée',p.type,p.id)).join('')||empty(vide)}</div>`;
}

// Emplacements [x, y, largeur, hauteur], d'après le plan des jardins 2027
const CARTE={'Jardin 6':[130,10,90,140],'Jardin 7':[320,60,82,140],'Jardin 8':[408,60,82,140],'Jardin 9':[496,60,82,140],'Jardin 10':[584,60,82,140],'Jardin 11':[672,60,82,140],'Jardin 12':[760,60,82,140],
'Jardin 1':[10,240,82,150],'Serre 1':[100,240,34,150],'Serre 2':[138,240,56,150],'Serre 3':[198,255,56,135],'Serre 4':[268,240,56,150],'Serre 5':[328,240,34,150],'Serre 6':[366,240,56,150],'Serre 7':[426,240,34,150],'Serre 8':[464,240,56,150],
'Jardin 2':[532,240,82,150],'Jardin 3':[620,240,82,150],'Jardin 4':[708,240,82,150],'Jardin 5':[796,240,82,150]};

function bloc(p){
  const [x,y,w,h]=CARTE[p.pos],serre=ABRIS.includes(p.type),cx=x+w/2,cy=y+h/2;
  const nom=w<50?p.name.replace(/^Serre /,'S'):p.name;
  const aire=surface(p)?surface(p).toLocaleString('fr-FR')+' m²':'';
  return `<g data-id="${p.id}" style="cursor:pointer"><title>${esc(p.name)} ${esc(aire)}</title>
<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${serre?w/3:8}" fill="${serre?'url(#verre)':'url(#terre)'}" stroke="${serre?'#c9902a':'#8a5a3b'}" stroke-width="1.5"/>
<text x="${cx}" y="${cy-4}" text-anchor="middle" font-size="${w<50?11:13}" font-weight="700" fill="#2c2416">${esc(nom)}</text>
<text x="${cx}" y="${cy+13}" text-anchor="middle" font-size="${w<50?8:11}" fill="#4d3f2a">${esc(aire)}</text></g>`;
}

function renderPlots(){
  db.plots.forEach(p=>{if(!p.pos&&CARTE[p.name.trim()])p.pos=p.name.trim();});
  const places=db.plots.filter(p=>CARTE[p.pos]);
  const autres=db.plots.filter(p=>!CARTE[p.pos]);
  const abris=db.plots.filter(p=>ABRIS.includes(p.type));
  const champ=db.plots.filter(p=>p.type==='Plein champ');
  shell('Plan des jardins',`🏡 Serres : ${totalSurface(abris)} · 🌾 Plein champ : ${totalSurface(champ)}. Touchez un emplacement pour le modifier.`,
    `<div style="overflow-x:auto;border-radius:18px"><svg id="carte" viewBox="0 0 890 400" style="display:block;width:100%;min-width:700px;background:#e4efd9">
<defs><linearGradient id="verre" x1="0" x2="1"><stop offset="0" stop-color="#f7b733"/><stop offset=".5" stop-color="#ffe29a"/><stop offset="1" stop-color="#f7b733"/></linearGradient>
<pattern id="terre" width="12" height="12" patternUnits="userSpaceOnUse"><rect width="12" height="12" fill="#ecc19c"/><rect width="4" height="12" fill="#e2ad83"/></pattern></defs>
<rect x="0" y="212" width="890" height="16" fill="#d8ccb4"/>
<rect x="235" y="60" width="42" height="36" rx="10" fill="#5aa9dd"/><rect x="180" y="158" width="96" height="48" rx="8" fill="#5f9e5a"/>
${places.map(bloc).join('')}</svg></div>
<button class="primary-btn add-btn" id="addSerre" style="margin-top:15px">＋ Ajouter une serre ou un abri</button><button class="secondary-btn add-btn" id="addChamp">＋ Ajouter une parcelle de plein champ</button>`
    +(autres.length?`<div class="section"><h2>Hors plan</h2>${autres.map(p=>card(p.name,p.area||'Surface non renseignée',p.type,p.id)).join('')}</div>`:''));
  document.querySelectorAll('#carte [data-id]').forEach(g=>g.onclick=()=>openDetail('plots',g.dataset.id));
  $('#addSerre').onclick=()=>openForm('plot','Serre');
  $('#addChamp').onclick=()=>openForm('plot','Plein champ');
  bindCards('plots');
}

function renderCrops(){
  shell('Mes cultures','Enregistre les espèces, variétés et dates clés.',`<button class="primary-btn add-btn" id="addCrop">＋ Ajouter une culture</button><div id="items">${[...db.crops].sort((a,b)=>a.name.trim().localeCompare(b.name.trim(),'fr',{sensitivity:'base'})).map(c=>card(c.name,`${c.variety||'Variété à préciser'} · ${c.plot||'Parcelle à préciser'}`,c.stage||'À renseigner',c.id)).join('')||empty('Aucune culture enregistrée. Tu pourras compléter cette partie quand tu le souhaites.')}</div>`);
  $('#addCrop').onclick=()=>openForm('crop');
  bindCards('crops');
}

// Les livraisons Cellier sont affichées dans le planning, pas comme des travaux
const estLivraison=t=>/^Livraison Cellier/.test(t.type||'');
const isoJour=d=>`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`;
let semaine=null; // lundi affiché

function lundiDe(d){const x=new Date(d.getFullYear(),d.getMonth(),d.getDate());x.setDate(x.getDate()-(x.getDay()+6)%7);return x;}
function numeroSemaine(d){const j=new Date(d);j.setDate(j.getDate()+3);const p=new Date(j.getFullYear(),0,4);return 1+Math.round((j-lundiDe(p))/604800000-3/7);}
function decale(d,n){const x=new Date(d);x.setDate(x.getDate()+n);return x;}

// Aperçu de la semaine en cours sur l'accueil
function apercuSemaine(){
  const box=document.querySelector('#apercuSemaine');
  if(!box)return;
  const lundi=lundiDe(new Date()),auj=isoJour(new Date());
  box.innerHTML=`<div style="font-size:15px;font-weight:700;margin-bottom:10px">CETTE SEMAINE · S${numeroSemaine(lundi)}</div>`
    +[0,1,2,3,4,5,6].map(n=>{
      const d=decale(lundi,n),iso=isoJour(d),liste=db.tasks.filter(t=>t.date===iso);
      const taches=liste.map(t=>{
        const texte=estLivraison(t)?'🚚 Livraison Cellier':[t.title,t.crop,t.plot].filter(Boolean).join(' · ');
        return `<div style="padding:3px 0;font-size:15px;font-weight:700;${t.done?'opacity:.5;text-decoration:line-through':''}">${esc(texte)}</div>`;
      }).join('')||'<div style="font-size:13px;color:#8a958e;padding:3px 0">Rien de prévu</div>';
      return `<div style="display:flex;gap:10px;background:${iso===auj?'#fff0c9':'#fff'};color:#12301f;border-radius:10px;padding:8px 10px;margin-bottom:6px;cursor:pointer"><div style="width:52px;flex:none;font-size:13px;text-transform:capitalize">${d.toLocaleDateString('fr-FR',{weekday:'short'})}<br><b style="font-size:20px">${d.getDate()}</b></div><div style="min-width:0;flex:1">${taches}</div></div>`;
    }).join('')+'<div style="height:6px"></div>';
  box.onclick=()=>{semaine=lundiDe(new Date());document.querySelector('.bottom-nav [data-tab="agenda"]').click();};
}

// Finances 2027 : recettes et quantités vendues au marché
const PRODUITS=["Ail","Aromatiques","Aubergines","Betteraves bottes","Betteraves kg","Blettes","Brocolis","Carottes bottes","Carottes vrac","Celeri rave","Choux chinois","Choux fleur","Choux","Choux raves","Choux bruxelles","Concombres","Courges","Courgettes","Echalotes","Épinard","Fenouil","Fèves","Fraises barquettes","Haricots","Mache","Melon","Navets bottes","Navets kg","Oignons bottes","Oignons","Pastèque","Patates douces","PDT nouvelles","PDT","Poireaux","Petits Pois","Poivrons","Poti-Butter","Radis bottes","Radis hiver","Radis noir","Salades kg","Salades","Tomates","Tomates Rondes","Tomates coulis"];
const MOIS=[['Janvier',1,5],['Février',6,9],['Mars',10,13],['Avril',14,17],['Mai',18,22],['Juin',23,26],['Juillet',27,31],['Août',32,35],['Septembre',36,39],['Octobre',40,44],['Novembre',45,48],['Décembre',49,52]];
let finVue='recettes',finMois=0;
const nombre=v=>Number(String(v??'').replace(',','.'))||0;
const euros=n=>n.toLocaleString('fr-FR',{maximumFractionDigits:2})+' €';
const semaines=m=>Array.from({length:MOIS[m][2]-MOIS[m][1]+1},(_,i)=>MOIS[m][1]+i);
// Recette du marché = CB + espèces
const marche=x=>nombre(x.cb)+nombre(x.es);
const caSemaine=w=>{const x=db.fin?.r?.[w]||{};return marche(x)+nombre(x.mr);};

// Comptes : conservés uniquement dans Supabase (table privée), jamais dans le code
let comptes=null,comptesDe=null;
async function chargerComptes(){
  const id=currentUser.id;
  const {data,error}=await supabaseClient.from('maraicher_comptes').select('data').maybeSingle();
  comptesDe=id;
  comptes=error?{erreur:error.message}:(data?.data||{erreur:'Aucun compte enregistré pour cet utilisateur.'});
  if(currentTab==='finance'&&finVue==='comptes')renderFinance();
}
async function sauverComptes(){
  const {error}=await supabaseClient.from('maraicher_comptes').upsert({user_id:currentUser.id,data:comptes,updated_at:new Date().toISOString()});
  if(error)alert('Comptes non enregistrés : '+error.message);
}
const CATS=['Frais bancaire','Com TPE','Péages','Gasoil','Autres'];
const somme=l=>l.reduce((s,v)=>s+nombre(v),0);
const recettesMois=m=>somme(m.cb)+somme(m.es)+somme(m.vi.map(x=>x[1]));
const chargesMois=m=>somme(Object.values(m.c))+somme(m.fr.map(x=>x[2]));

let lignesSup=0;

// Lecture d'un ticket : propose TTC et TVA, à vérifier avant d'enregistrer
function lireMontants(texte){
  const lignes=texte.split('\n');
  const montants=l=>[...l.replace(/(\d)\s*([.,])\s*(\d{2})(?!\d)/g,'$1.$3').replace(/\d+([.,]\d+)?\s*%/g,' ').matchAll(/(?<![\d.])\d{1,6}\.\d{2}(?!\d)/g)].map(x=>Number(x[0]));
  const taux=Number((texte.match(/(?<!\d)(20|10|5[.,]5|2[.,]1)([.,]00?)?\s*%/)||[])[1]?.replace(',','.'))||0;
  const totaux=lignes.filter(l=>/ttc|total|net [àa] payer|montant/i.test(l)).flatMap(montants);
  const ttc=Math.max(0,...(totaux.length?totaux:lignes.flatMap(montants)));
  const lues=lignes.filter(l=>/t\.?v\.?a/i.test(l)).flatMap(montants).filter(v=>v>0&&v<=ttc*.1668);
  const attendu=taux?ttc*taux/(100+taux):0;
  let tva=lues.length?(attendu?lues.reduce((p,v)=>Math.abs(v-attendu)<Math.abs(p-attendu)?v:p):Math.min(...lues)):attendu;
  return {ttc,tva:Math.round(tva*100)/100,taux,calculee:!lues.length&&tva>0};
}
async function importerTicket(fichier){
  const etat=$('#etatTicket');
  try{
    etat.textContent='Lecture de la photo… (la première fois peut prendre une minute)';
    if(!window.Tesseract)await new Promise((ok,non)=>{const s=document.createElement('script');s.src='https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/dist/tesseract.min.js';s.onload=ok;s.onerror=non;document.head.appendChild(s);});
    const {data}=await Tesseract.recognize(fichier,'fra');
    etat.textContent='';
    verifierTicket(lireMontants(data.text),/gazole|gasoil|diesel/i.test(data.text)?'Gasoil':/p[ée]age|autoroute/i.test(data.text)?'Péages':'Autres');
  }catch(e){
    etat.textContent='Lecture impossible. Vérifiez la connexion ou saisissez les montants à la main.';
  }
}
function verifierTicket(r,type){
  const mois=finMois,d=document.createElement('dialog');
  const alerte=!r.ttc?'Montant illisible : saisissez-le.':!r.tva?'TVA non trouvée : saisissez-la.':r.calculee?`TVA calculée à partir du taux de ${r.taux} %.`:'Comparez avec le ticket avant d’enregistrer.';
  d.innerHTML=`<div class="dialog-head"><div><p class="eyebrow">${MOIS[mois][0]}</p><h2>Vérifier le ticket</h2></div></div><p style="font-size:13px">${alerte}</p>
<div class="field"><label>Type</label><select>${['Gasoil','Péages','Autres','Cellier'].map(t=>`<option ${t===type?'selected':''}>${t}</option>`).join('')}</select></div>
<div class="field"><label>Libellé</label><input></div><div class="field"><label>Total TTC</label><input inputmode="decimal"></div><div class="field"><label>TVA</label><input inputmode="decimal"></div>
<div class="form-actions"><button type="button" class="secondary-btn">Annuler</button><button type="button" class="primary-btn">Enregistrer</button></div>`;
  document.body.appendChild(d);
  const [libelle,ttc,tva]=d.querySelectorAll('input'),choix=d.querySelector('select');
  ttc.value=r.ttc||'';tva.value=r.tva||'';
  d.onclose=()=>d.remove();
  d.querySelector('.secondary-btn').onclick=()=>d.close();
  d.querySelector('.primary-btn').onclick=()=>{
    const t=Math.abs(nombre(ttc.value)),v=Math.abs(nombre(tva.value)),m=comptes.mois[mois];
    if(!t||v>=t){alert('Vérifiez le total TTC et la TVA.');return;}
    if(choix.value==='Cellier')m.tc=-v;
    else m.fr.push([choix.value,choix.value==='Autres'?libelle.value.trim():'',-t,-Math.round((t-v)*100)/100,-v]);
    sauverComptes();d.close();renderFinance();
  };
  d.showModal();
}

function corpsComptes(){
  if(!currentUser)return empty('Connectez-vous pour voir vos comptes.');
  if(!comptes||comptesDe!==currentUser.id){comptes=null;chargerComptes();return empty('Chargement des comptes…');}
  if(comptes.erreur)return empty(esc(comptes.erreur));
  if(finMois===12)return corpsBilan();
  const m=comptes.mois[finMois];
  let debut=nombre(comptes.debut);
  comptes.mois.slice(0,finMois).forEach(x=>debut+=recettesMois(x)+chargesMois(x));
  const fin=debut+recettesMois(m)+chargesMois(m);
  const c='border:1px solid #9aa89d;padding:3px 6px;white-space:nowrap;';
  const champ=(attr,v,w=78,texte)=>`<input ${attr} value="${esc(v??'')}" style="width:${w}px;padding:6px 4px;border:0;background:#fffbe9;text-align:${texte?'left':'right'}">`;
  const td=(x,style='')=>`<td style="${c}text-align:right;${style}">${x}</td>`;
  const th=(x,span=1)=>`<th colspan="${span}" style="${c}background:#244b35;color:#fff">${x}</th>`;
  const table=(titre,contenu)=>`<div style="max-width:100%;overflow-x:auto"><h2 style="font-size:16px;margin:4px 0">${titre}</h2><table style="border-collapse:collapse;background:#fff;font-size:13px">${contenu}</table></div>`;
  const parCat=cat=>m.fr.filter(x=>x[0]===cat);
  const tot=cat=>somme(parCat(cat).map(x=>x[2]));
  // Détails | Produits | Charges, dans l'ordre du tableau
  const rang=(nom,produit,charge,gras)=>`<tr><th style="${c}text-align:left;${gras?'background:#fff0c9':''}">${nom}</th>${td(produit,gras?'background:#fff0c9;font-weight:700':'')}${td(charge,gras?'background:#fff0c9;font-weight:700':'')}</tr>`;
  const auto=(nom,cat)=>rang(nom,'',euros(tot(cat)));
  const fixe=i=>rang(esc(comptes.labels[i]),'',champ(`data-charge="${i}"`,m.c[i]));
  const indices=comptes.labels.map((l,i)=>l?i:-1).filter(i=>i>=0);
  const coupe=comptes.labels.indexOf('EDF');
  const details=table('Détails',`<tr>${th('Détails')}${th('Produits')}${th('Charges')}</tr>`
    +rang('SOLDE','',finMois?euros(debut):champ('data-debut',comptes.debut))
    +rang('Remise carte',euros(somme(m.cb)),'')+rang('Espèces',euros(somme(m.es)),'')+rang('Virements',euros(somme(m.vi.map(x=>x[1]))),'')
    +indices.filter(i=>i<coupe).map(fixe).join('')+auto('Com TPE','Com TPE')+auto('Frais bancaire','Frais bancaire')
    +indices.filter(i=>i>=coupe).map(fixe).join('')+auto('Péages','Péages')+auto('Gasoil','Gasoil')+auto('Autres','Autres')
    +rang('TOTAL',euros(recettesMois(m)),euros(debut+chargesMois(m)),true)
    +rang('SOLDE FINAL','',`<span style="color:${fin<0?'#8f2f22':'#1d5c33'}">${euros(fin)}</span>`,true));
  // Dépenses : une colonne par type, comme dans Excel
  const cats=['Frais bancaire','Com TPE','Péages','Gasoil'],autres=parCat('Autres');
  const n=Math.max(8,...cats.map(x=>parCat(x).length),autres.length)+lignesSup;
  const caseDe=(cat,r,k,w,texte)=>champ(`data-cat="${cat}" data-n="${r}" data-k="${k}"`,parCat(cat)[r]?.[k],w,texte);
  const depenses=table('DÉPENSES <small>(avec un signe -)</small>',`<tr>${th('Frais')}${th('Com TPE')}${th('Péages')}${th('Gasoil')}${th('Autres',2)}${th('HT')}${th('TVA')}</tr>`
    +Array.from({length:n},(_,r)=>'<tr>'+cats.map(x=>td(caseDe(x,r,2))).join('')+td(caseDe('Autres',r,1,110,true))+td(caseDe('Autres',r,2))+td(caseDe('Autres',r,3,60))+td(caseDe('Autres',r,4,60))+'</tr>').join('')
    +'<tr>'+[...cats.map(x=>euros(tot(x))),'Total',euros(tot('Autres')),euros(somme(autres.map(x=>x[3]))),euros(somme(autres.map(x=>x[4])))].map(x=>td(x,'font-weight:700;background:#fff0c9')).join('')+'</tr>');
  // Recettes
  const nr=Math.max(8,m.cb.length+2,m.es.length+2,m.vi.length+2);
  const recettes=table('RECETTES',`<tr>${th('Remise CB')}${th('Espèces')}${th('Virements',2)}</tr>`
    +Array.from({length:nr},(_,r)=>`<tr>${td(champ(`data-rec="cb" data-n="${r}"`,m.cb[r]))}${td(champ(`data-rec="es" data-n="${r}"`,m.es[r]))}${td(champ(`data-vi="0" data-n="${r}"`,m.vi[r]?.[0],100,true))}${td(champ(`data-vi="1" data-n="${r}"`,m.vi[r]?.[1]))}</tr>`).join('')
    +'<tr>'+[euros(somme(m.cb)),euros(somme(m.es)),'Total',euros(somme(m.vi.map(x=>x[1])))].map(x=>td(x,'font-weight:700;background:#fff0c9')).join('')+'</tr>');
  // TVA : TTC, HT, TVA
  const charge=nom=>Math.abs(nombre(m.c[comptes.labels.indexOf(nom)]));
  const lignes=[['Bouygues',charge('Bouygues')],['Creditpar (camion)',charge('Location camion')]].map(([nom,ttc])=>[nom,ttc,ttc/6]);
  // TVA lue sur le ticket si elle existe, sinon 20 %
  lignes.unshift(...['Gasoil','Péages'].map(cat=>[cat,Math.abs(tot(cat)),somme(parCat(cat).map(x=>Math.abs(x[4]??x[2]/6)))]));
  lignes.splice(2,0,['Autres',Math.abs(tot('Autres')),Math.abs(somme(autres.map(x=>x[4])))],['Cellier',charge('Cellier'),Math.abs(nombre(m.tc))]);
  const tva=table('TVA',`<tr>${th('')}${th('TTC')}${th('HT')}${th('TVA')}</tr>`+lignes.map(([nom,ttc,t])=>`<tr><th style="${c}text-align:left">${nom}</th>${td(euros(ttc))}${td(nom==='Autres'?euros(Math.abs(somme(autres.map(x=>x[3])))):euros(ttc?ttc-t:0))}${td(nom==='Cellier'?champ('data-tc',m.tc):euros(t))}</tr>`).join('')
    +`<tr><th style="${c}text-align:left">Total TVA</th>${td('')}${td('')}${td(euros(somme(lignes.map(x=>x[2]))),'font-weight:700')}</tr>`);
  return `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px"><label class="primary-btn" style="padding:12px 16px;border-radius:12px;cursor:pointer">📷 Photo d’un ticket ou d’une facture<input type="file" id="ticket" accept="image/*" hidden></label><button class="secondary-btn" id="plusLigne" style="padding:12px 16px">＋ Ligne de dépenses</button></div><p id="etatTicket" style="font-size:13px"></p><p style="font-size:12px;margin:0 0 8px">Remplissez les cases jaunes. Gasoil, péages et commissions carte (Com TPE) : tableau DÉPENSES.</p><div style="display:flex;flex-wrap:wrap;gap:16px;align-items:flex-start">${details}${depenses}${recettes}${tva}</div>`;
}
// Page Bilan : toute l'année, après Décembre dans la liste des mois
function corpsBilan(){
  const tous=comptes.mois,t=f=>tous.reduce((s,x)=>s+f(x),0);
  const bloc=(titre,lignes)=>`<div style="background:#fff;border-radius:14px;padding:12px;margin-bottom:12px"><h2 style="font-size:16px;margin:0 0 8px">${titre}</h2>${lignes}</div>`;
  const ligne=(g,v,gras)=>`<div style="display:flex;justify-content:space-between;gap:8px;padding:5px 0;border-bottom:1px solid #eef1ec;font-size:14px;${gras?'font-weight:700':''}"><span>${g}</span><span>${euros(v)}</span></div>`;
  const rec=t(recettesMois),dep=t(chargesMois);
  return bloc('Recettes',ligne('Remises CB',t(x=>somme(x.cb)))+ligne('Espèces',t(x=>somme(x.es)))+ligne('Virements',t(x=>somme(x.vi.map(v=>v[1]))))+ligne('Total recettes',rec,true))
    +bloc('Charges fixes',comptes.labels.map((l,i)=>l?ligne(esc(l),t(x=>nombre(x.c[i]))):'').join(''))
    +bloc('Frais et autres',CATS.map(c=>ligne(c,t(x=>somme(x.fr.filter(f=>f[0]===c).map(f=>f[2]))))).join(''))
    +bloc('Résultat',ligne('Solde au 1er janvier',nombre(comptes.debut))+ligne('Recettes',rec)+ligne('Dépenses',dep)+ligne('Solde fin décembre',nombre(comptes.debut)+rec+dep,true));
}
function brancherComptes(){
  if(!comptes||comptes.erreur||finMois===12)return;
  const m=comptes.mois[finMois];
  const val=el=>nombre(el.value.replace(/\s/g,''));
  // on redessine après un court délai pour laisser passer à la case suivante
  const maj=()=>{sauverComptes();setTimeout(()=>{
    const f=document.activeElement,cle=f?.tagName==='INPUT'?[...f.attributes].filter(x=>x.name.startsWith('data-')).map(x=>`[${x.name}="${x.value}"]`).join(''):'';
    const y=scrollY,x=[...document.querySelectorAll('main table')].map(t=>t.parentElement.scrollLeft);
    renderFinance();
    document.querySelectorAll('main table').forEach((t,i)=>t.parentElement.scrollLeft=x[i]);
    if(cle)document.querySelector(cle)?.focus({preventScroll:true});
    scrollTo(0,y);
  },50);};
  const sur=(sel,fn)=>document.querySelectorAll(sel).forEach(el=>el.onchange=()=>{fn(el);maj();});
  $('#ticket').onchange=e=>{const f=e.target.files[0];e.target.value='';if(f)importerTicket(f);};
  $('#plusLigne').onclick=()=>{lignesSup++;const y=scrollY;renderFinance();scrollTo(0,y);};
  sur('[data-charge]',el=>{m.c[el.dataset.charge]=val(el);});
  sur('[data-debut]',el=>{comptes.debut=val(el);});
  sur('[data-tc]',el=>{m.tc=val(el);});
  sur('[data-rec]',el=>{const {rec,n:r}=el.dataset,l=m[rec];if(el.value.trim()==='')l.splice(r,1);else if(l[r]===undefined)l.push(val(el));else l[r]=val(el);});
  sur('[data-vi]',el=>{const {vi,n:r}=el.dataset;let x=m.vi[r];if(!x){x=['',0];m.vi.push(x);}x[vi]=vi==='1'?val(el):el.value.trim();if(!x[0]&&!x[1])m.vi.splice(m.vi.indexOf(x),1);});
  sur('[data-cat]',el=>{const {cat,n:r,k}=el.dataset;let x=m.fr.filter(f=>f[0]===cat)[r];if(!x){x=[cat,'',0];m.fr.push(x);}x[k]=k==='1'?el.value.trim():val(el);if(!x[1]&&!x[2]&&!x[3]&&!x[4])m.fr.splice(m.fr.indexOf(x),1);});
}

function renderFinance(){
  const cell='border:1px solid #dfe6de;padding:6px;white-space:nowrap;';
  const champ=(attr,v)=>`<input ${attr} value="${esc(v??'')}" inputmode="decimal" style="width:68px;padding:8px 4px;border:1px solid #cfd8d0;border-radius:8px;text-align:right">`;
  const table=(tete,lignes)=>`<div style="overflow-x:auto;background:#fff;border-radius:12px"><table style="border-collapse:collapse;width:100%;font-size:13px"><tr style="background:#244b35;color:#fff">${tete.map(t=>`<th style="${cell}">${t}</th>`).join('')}</tr>${lignes}</table></div>`;
  if(finVue!=='comptes'&&finMois===12)finMois=11;
  const cleQ=finVue==='resto'?'qr':'q',sem=finMois<12?semaines(finMois):[],collant=cell+'position:sticky;left:0;background:#fff;text-align:left;';
  let corps;
  if(finVue==='recettes'){
    corps=table(['Semaine','Clients','CB','Espèces','Panier moyen','Mag / resto','Total'],
      sem.map(w=>{const x=db.fin?.r?.[w]||{};return `<tr><th style="${collant}">S${w}</th>${['cl','cb','es'].map(k=>`<td style="${cell}">${champ(`data-r="${w}" data-k="${k}"`,x[k])}</td>`).join('')}<td style="${cell}" id="pan${w}"></td><td style="${cell}">${champ(`data-r="${w}" data-k="mr"`,x.mr)}</td><td style="${cell}font-weight:700" id="tot${w}"></td></tr>`;}).join(''))
      +`<div class="section"><h2>Chiffre d’affaires 2027</h2>${table(['Mois','CA'],MOIS.map((m,i)=>`<tr><th style="${cell}text-align:left">${m[0]}</th><td style="${cell}text-align:right" id="ca${i}"></td></tr>`).join('')+`<tr style="background:#fff0c9"><th style="${cell}text-align:left">TOTAL</th><th style="${cell}text-align:right" id="caAn"></th></tr>`)}</div>`;
  }else if(finVue==='comptes'){
    corps=corpsComptes();
  }else{
    corps=table(['Produit',...sem.map(w=>'S'+w),'Total mois','Total année'],
      PRODUITS.map((p,i)=>`<tr><th style="${collant}">${esc(p)}</th>${sem.map(w=>`<td style="${cell}">${champ(`data-q="${i}" data-w="${w}"`,db.fin?.[cleQ]?.[p]?.[w])}</td>`).join('')}<td style="${cell}" id="qm${i}"></td><td style="${cell}font-weight:700" id="qa${i}"></td></tr>`).join(''));
  }
  const onglet=(v,t)=>`<button class="${finVue===v?'primary-btn':'secondary-btn'}" data-vue="${v}" style="flex:1 1 45%;opacity:${finVue===v?1:.6}">${t}</button>`;
  shell('Finances 2027',finMois===12?'Bilan de l’année':`${MOIS[finMois][0]} · semaines ${MOIS[finMois][1]} à ${MOIS[finMois][2]}`,
    `<div style="display:flex;flex-wrap:wrap;gap:8px;margin-bottom:10px">${onglet('recettes','Recettes')}${onglet('quantites','Quantités marché')}${onglet('resto','Quantités resto co / magasins')}${onglet('comptes','Comptes')}</div><select id="mois" style="width:100%;padding:10px;border-radius:10px;margin-bottom:12px">${MOIS.map((m,i)=>`<option value="${i}" ${i===finMois?'selected':''}>${m[0]}</option>`).join('')}${finVue==='comptes'?`<option value="12" ${finMois===12?'selected':''}>📊 Bilan</option>`:''}</select>${corps}`);
  const totaux=()=>{
    if(finVue==='comptes')return;
    if(finVue==='recettes'){
      sem.forEach(w=>{const x=db.fin?.r?.[w]||{};$('#pan'+w).textContent=nombre(x.cl)?euros(marche(x)/nombre(x.cl)):'';$('#tot'+w).textContent=euros(caSemaine(w));});
      let an=0;
      MOIS.forEach((m,i)=>{const t=semaines(i).reduce((s,w)=>s+caSemaine(w),0);an+=t;$('#ca'+i).textContent=euros(t);});
      $('#caAn').textContent=euros(an);
    }else PRODUITS.forEach((p,i)=>{
      const v=db.fin?.[cleQ]?.[p]||{},somme=l=>Math.round(l.reduce((s,x)=>s+nombre(x),0)*100)/100;
      $('#qm'+i).textContent=somme(sem.map(w=>v[w]))||'';$('#qa'+i).textContent=somme(Object.values(v))||'';
    });
  };
  totaux();
  if(finVue==='comptes')brancherComptes();
  document.querySelectorAll('[data-vue]').forEach(b=>b.onclick=()=>{finVue=b.dataset.vue;renderFinance();});
  $('#mois').onchange=e=>{finMois=Number(e.target.value);renderFinance();};
  document.querySelectorAll('[data-r],[data-q]').forEach(el=>el.onchange=()=>{
    db.fin=db.fin||{};
    const d=el.dataset,groupe=d.r?(db.fin.r=db.fin.r||{}):(db.fin[cleQ]=db.fin[cleQ]||{});
    const cle=d.r||PRODUITS[d.q];
    (groupe[cle]=groupe[cle]||{})[d.r?d.k:d.w]=el.value.trim();
    save();totaux();
  });
}

function renderAgenda(){
  if(!semaine){
    const auj=isoJour(new Date());
    const prochain=db.tasks.filter(t=>!t.done&&t.date>=auj).map(t=>t.date).sort()[0];
    semaine=lundiDe(prochain?new Date(prochain+'T12:00'):new Date());
  }
  const jours=[0,1,2,3,4,5,6].map(n=>decale(semaine,n));
  const bloc=jours.map(d=>{
    const iso=isoJour(d),duJour=db.tasks.filter(t=>t.date===iso);
    const livraisons=duJour.filter(estLivraison).map(t=>`<div data-task="${t.id}" style="background:#ffe9b8;border-radius:10px;padding:8px;margin-top:8px;font-size:12px;cursor:pointer">🚚 <b>Livraison Cellier</b><br>${esc((t.crop||'').replace('Plants (plateaux) : ',''))}</div>`).join('');
    const travaux=duJour.filter(t=>!estLivraison(t)).map(t=>`<div data-task="${t.id}" style="background:#eef4e9;border-left:4px solid #244b35;border-radius:8px;padding:8px;margin-top:8px;font-size:12px;cursor:pointer;${t.done?'opacity:.5;text-decoration:line-through':''}"><b>${esc(t.title)} · ${esc(t.crop||'')}</b><br>${esc([t.plot,(t.type||'').replace(/^S\d+ · /,'')].filter(Boolean).join(' · '))}</div>`).join('');
    return `<div style="background:#fff;border:1px solid #dfe6de;border-radius:14px;padding:10px;min-width:0"><div style="display:flex;justify-content:space-between;align-items:center"><b style="text-transform:capitalize">${d.toLocaleDateString('fr-FR',{weekday:'long',day:'numeric',month:'short'})}</b><button data-add="${iso}" class="icon-btn" style="width:30px;height:30px" aria-label="Ajouter">＋</button></div>${livraisons}${travaux}${livraisons||travaux?'':'<div style="font-size:12px;color:#8a958e;margin-top:8px">Rien de prévu</div>'}</div>`;
  }).join('');
  const sansDate=db.tasks.filter(t=>!t.date&&!t.done);
  const retard=db.tasks.filter(t=>!t.done&&!estLivraison(t)&&t.date&&t.date<isoJour(new Date())).sort((x,y)=>x.date.localeCompare(y.date));
  shell('Agenda',`Semaine ${numeroSemaine(semaine)} · du ${semaine.toLocaleDateString('fr-FR')} au ${jours[6].toLocaleDateString('fr-FR')}`,
    (retard.length?`<div style="border:2px solid #8f2f22;border-radius:14px;padding:10px;margin-bottom:12px"><h2 style="font-size:16px;color:#8f2f22">En retard (${retard.length})</h2>${retard.map(t=>card(`${t.title} · ${t.crop||''}`,`${new Date(t.date+'T12:00').toLocaleDateString('fr-FR')} · ${t.plot||''}`,'À faire',t.id)).join('')}</div>`:'')
    +`<div style="display:flex;gap:8px;margin-bottom:12px"><button class="secondary-btn" style="flex:1" id="avant">← Précédente</button><button class="secondary-btn" style="flex:1" id="apres">Suivante →</button></div><div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px">${bloc}</div>`
    +(sansDate.length?`<div class="section"><h2>Sans date</h2>${sansDate.map(t=>card(t.title,t.crop||'',t.type||'Intervention',t.id)).join('')}</div>`:''));
  $('#avant').onclick=()=>{semaine=decale(semaine,-7);renderAgenda();};
  $('#apres').onclick=()=>{semaine=decale(semaine,7);renderAgenda();};
  document.querySelectorAll('[data-task]').forEach(el=>el.onclick=()=>openDetail('tasks',el.dataset.task));
  document.querySelectorAll('[data-add]').forEach(b=>b.onclick=()=>{openForm('task');$('#formFields [name="date"]').value=b.dataset.add;});
  bindCards('tasks');
}

function renderTasks(){
  const chips=['Toutes','À faire','Terminées'];
  shell('Travaux techniques','Planifie taille, palissage, faux semis, désherbage et suivi.',`<button class="primary-btn add-btn" id="addTask">＋ Planifier une intervention</button><div class="filter-row">${chips.map(x=>`<button class="filter-chip ${currentFilter===x?'active':''}" data-filter="${x}">${x}</button>`).join('')}</div><div id="items">${taskCards()}</div>`);
  document.querySelectorAll('[data-filter]').forEach(b=>b.onclick=()=>{
    currentFilter=b.dataset.filter;
    renderTasks();
  });
  $('#addTask').onclick=()=>openForm('task');
  bindCards('tasks');
}

function taskCards(){
  let a=db.tasks.filter(t=>!estLivraison(t)).filter(t=>currentFilter==='Toutes'||(currentFilter==='Terminées'?t.done:!t.done)).sort((x,y)=>(x.date||'').localeCompare(y.date||''));
  return a.map(t=>card(t.title,`${t.date||'Date à définir'} · ${t.crop||'Culture à préciser'} · ${t.plot||'Parcelle à préciser'}`,t.done?'Terminée':t.type||'Intervention',t.id)).join('')||empty('Aucune intervention dans cette catégorie.');
}

function renderAdvisor(){
  shell('Mon conseiller technique','Un espace pour préparer tes questions et centraliser les observations.',`<div class="notice">Le bouton ouvre ChatGPT avec votre compte. Votre question et la liste de vos cultures lui sont transmises. Ses réponses peuvent contenir des erreurs : vérifiez surtout les traitements.</div><div class="advisor-box"><h3>Poser une question à ChatGPT</h3><textarea id="question" placeholder="Ex. : quand faire le premier effeuillage des tomates ?"></textarea><button class="primary-btn add-btn" style="margin-top:10px" id="askAI">Demander à ChatGPT</button><p id="answer" style="font-size:13px"></p><button class="secondary-btn add-btn" id="saveQuestion">Enregistrer dans mes notes</button></div><div class="section"><h2 style="font:800 18px Manrope">Mes notes</h2><div id="notesList">${db.notes.map(n=>`<div class="list-card"><div><b>${esc(n.text)}</b><small>${new Date(n.date).toLocaleDateString('fr-FR')}</small></div></div>`).join('')||empty('Tes notes apparaîtront ici.')}</div></div>`);
  $('#askAI').onclick=()=>{
    const question=$('#question').value.trim();
    if(!question)return;
    const cultures=db.crops.map(c=>[c.name.trim(),c.variety,c.plot].filter(Boolean).join(' / ')).join('; ');
    const texte='Tu es conseiller en maraîchage biologique en France. Réponds de façon concrète et brève.\nMes cultures : '+cultures.slice(0,1500)+'\nMa question : '+question.slice(0,1000);
    navigator.clipboard?.writeText(texte).catch(()=>{});
    window.open('https://chatgpt.com/?q='+encodeURIComponent(texte),'_blank','noopener');
    $('#answer').textContent='Si la question n’apparaît pas dans ChatGPT, collez-la : elle a été copiée.';
  };
  $('#saveQuestion').onclick=()=>{
    let v=$('#question').value.trim();
    if(!v)return;
    db.notes.unshift({text:v,date:new Date().toISOString()});
    save();
    renderAdvisor();
  };
}

function card(title,sub,pill,id){
  return `<div class="list-card" data-id="${id}"><div><b>${esc(title)}</b><small>${esc(sub)}</small></div><span class="pill">${esc(pill)}</span></div>`;
}

function bindCards(type){
  document.querySelectorAll('.list-card[data-id]').forEach(el=>el.onclick=()=>openDetail(type,el.dataset.id));
}

const fields={
  plot:[['name','Nom de la parcelle','text','Ex. : Serre 1'],['type','Type','select',['Serre','Plein champ','Tunnel','Pépinière','Autre']],['area','Surface','text','Ex. : 300 m²'],['notes','Notes','textarea','Sol, équipements, particularités…']],
  crop:[['name','Culture','text','Ex. : tomate'],['variety','Variété','text','Nom de la variété'],['plot','Parcelle','select',()=>db.plots.map(p=>p.name)],['stage','Stade actuel','select',['Semis','Pépinière','Plantation récente','Croissance','Floraison / fructification','Récolte','Fin de culture']],['sow','Date de semis','date'],['plant','Date de plantation','date'],['notes','Notes','textarea','Densité, conduite, observations…']],
  task:[['title','Intervention','select',['Faux semis','Préparation du sol','Semis','Plantation','Désherbage manuel','Désherbage mécanique','Taille','Ébourgeonnage','Effeuillage','Palissage','Irrigation','Fertilisation','Surveillance maladies / ravageurs','Récolte','Autre']],['date','Date prévue','date'],['type','Précision','text','Ex. : 1er passage, côté nord…'],['crop','Culture concernée','select',()=>['Non précisé',...[...new Set(db.crops.map(c=>c.name.trim()))].sort((a,b)=>a.localeCompare(b,'fr',{sensitivity:'base'}))]],['plot','Parcelle','select',()=>db.plots.map(p=>p.name)],['notes','Consignes / observations','textarea','Conditions, matériel, résultat…']]
};

function openForm(type,plotType,item){
  const title={plot:'Nouvelle parcelle',crop:'Nouvelle culture',task:'Nouvelle intervention'}[type];
  $('#formTitle').textContent=item?item.name:title;
  $('#formEyebrow').textContent=item?'MODIFIER':'AJOUTER';
  $('#formFields').innerHTML=fields[type].map(f=>{
    let [key,label,kind,extra]=f;
    let input='';
    if(kind==='select'){
      let opts=typeof extra==='function'?extra():extra;
      input=`<select name="${key}">${opts.map(o=>`<option>${esc(o)}</option>`).join('')}</select>`;
    }else if(kind==='textarea'){
      input=`<textarea name="${key}" placeholder="${esc(extra||'')}"></textarea>`;
    }else{
      input=`<input name="${key}" type="${kind}" placeholder="${esc(extra||'')}">`;
    }
    return `<div class="field"><label>${label}</label>${input}</div>`;
  }).join('');
  if(plotType)$('#formFields [name="type"]').value=plotType;
  if(type==='crop'&&item&&plantsRecus(item))$('#formFields [name="sow"]').closest('.field').remove();
  if(item)fields[type].forEach(([key])=>{const champ=$(`#formFields [name="${key}"]`);if(champ)champ.value=item[key]||'';});
  $('#entryDialog').showModal();
  $('#entryForm').onsubmit=e=>{
    e.preventDefault();
    // La croix ferme la fenêtre sans rien enregistrer
    if(e.submitter?.value==='cancel'){$('#entryDialog').close();return;}
    let data=Object.fromEntries(new FormData(e.target).entries());
    if(item){
      // Si le nom change, les cultures et travaux liés suivent
      if(type==='plot'&&data.name!==item.name)[...db.crops,...db.tasks].forEach(x=>{if(x.plot===item.name)x.plot=data.name;});
      // Les travaux liés à la culture suivent son nouveau nom et sa parcelle
      if(type==='crop')db.tasks.forEach(t=>{
        if(t.crop?.trim()===item.name.trim()&&t.plot?.trim()===item.plot?.trim()){
          t.crop=data.name;
          if(data.plot)t.plot=data.plot;
        }
      });
      Object.assign(item,data);
      save();
      $('#entryDialog').close();
      render();
      return;
    }
    data.id=crypto.randomUUID();
    if(type==='task')data.done=false;
    db[type==='plot'?'plots':type==='crop'?'crops':'tasks'].push(data);
    save();
    $('#entryDialog').close();
    render();
  };
}

const plantsRecus=c=>/livraison plants/i.test(c.notes||'');

function openDetail(type,id){
  let key=type,item=db[key].find(x=>x.id===id);
  if(!item)return;
  detailRef={type,id};
  $('#detailTitle').textContent=item.name||item.title;
  const labels={name:'Nom',title:'Intervention',type:'Type',area:'Surface',variety:'Variété',plot:'Parcelle',stage:'Stade',sow:'Semis',plant:'Plantation',date:'Date prévue',crop:'Culture',notes:'Notes',done:'Statut'};
  $('#detailBody').innerHTML=Object.entries(item).filter(([k])=>k!=='id'&&k!=='pos'&&!(k==='sow'&&plantsRecus(item))).map(([k,v])=>`<div class="detail-line"><span>${labels[k]||k}</span>${esc(k==='done'?(v?'Terminée':'À faire'):v||'Non renseigné')}</div>`).join('');
  $('#deleteEntry').style.display='inline-block';
  $('#deleteEntry').onclick=()=>{
    if(confirm('Supprimer cet élément ?')){
      db[key]=db[key].filter(x=>x.id!==id);
      save();
      $('#detailDialog').close();
      render();
    }
  };
  $('#closeDetail').onclick=$('#closeDetail2').onclick=()=>$('#detailDialog').close();
  if(type==='tasks'){
    $('#detailBody').insertAdjacentHTML('beforeend',`<button class="secondary-btn" id="toggleDone" style="width:100%;margin-top:12px">${item.done?'Remettre à faire':'Marquer comme terminé'}</button>`);
    $('#toggleDone').onclick=()=>{
      item.done=!item.done;
      save();
      $('#detailDialog').close();
      render();
    };
  }
  if(type==='plots'||type==='crops'){
    $('#detailBody').insertAdjacentHTML('beforeend','<button class="primary-btn" id="editEntry" style="width:100%;margin-top:12px">Modifier</button>');
    $('#editEntry').onclick=()=>{
      $('#detailDialog').close();
      openForm(type==='plots'?'plot':'crop',null,item);
    };
  }
  $('#detailDialog').showModal();
}

$('#exportBtn').onclick=()=>{
  const blob=new Blob([JSON.stringify(db,null,2)],{type:'application/json'});
  const a=document.createElement('a');
  a.href=URL.createObjectURL(blob);
  a.download='maraicher-pro-donnees.json';
  a.click();
  URL.revokeObjectURL(a.href);
};

$('#importBtn').onclick=()=>$('#importFile').click();

$('#importFile').onchange=async e=>{
  const file=e.target.files[0];
  if(!file)return;
  try{
    const data=JSON.parse(await file.text());
    if(!data||!Array.isArray(data.plots))throw new Error();
    if(!confirm('Importer les données ? Cela remplacera les données actuelles de cet appareil.'))return;
    db={
      fin:data.fin,
      plan:data.plan,
      plots:data.plots,
      crops:Array.isArray(data.crops)?data.crops:[],
      tasks:Array.isArray(data.tasks)?data.tasks:[],
      notes:Array.isArray(data.notes)?data.notes:[]
    };
    save();
    renderHome();
    alert('Importation réussie !');
  }catch(err){
    alert('Fichier invalide. Vérifie le fichier choisi.');
  }
  e.target.value='';
};

if('serviceWorker'in navigator){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
}

renderHome();

// Reste connecté après la fermeture de l'appli
supabaseClient.auth.getSession().then(({data})=>{
  if(data.session) connect(data.session.user);
});

apercuSemaine();
