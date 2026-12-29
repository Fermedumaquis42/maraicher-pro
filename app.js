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

function render(){
  if(currentTab==='home'){renderHome();return;}
  if(currentTab==='plots')renderPlots();
  if(currentTab==='crops')renderCrops();
  if(currentTab==='tasks')renderTasks();
  if(currentTab==='advisor')renderAdvisor();
}

function renderHome(){
  $('main').innerHTML=homeMarkup;
  const upcoming=db.tasks.filter(t=>!t.done).sort((a,b)=>(a.date||'').localeCompare(b.date||'')).slice(0,3);
  $('#todayTasks').innerHTML=upcoming.length?upcoming.map(t=>`<div class="list-card" data-open="tasks" data-id="${t.id}"><div><b>${esc(t.title)}</b><small>${esc(t.crop||'Culture à préciser')} · ${esc(t.plot||'Parcelle à préciser')}</small></div><span class="task-date">${t.date?new Date(t.date+'T12:00:00').toLocaleDateString('fr-FR',{day:'2-digit',month:'short'}):'À dater'}</span></div>`).join(''):'Aucun travail planifié pour le moment.<br>Ajoute tes premières interventions.';
  $('#greenhouseArea').textContent=totalSurface(db.plots.filter(p=>ABRIS.includes(p.type)));
  $('#fieldArea').textContent=totalSurface(db.plots.filter(p=>p.type==='Plein champ'));
  $('#taskCount').textContent=db.tasks.filter(t=>!t.done).length;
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

function renderPlots(){
  const abris=db.plots.filter(p=>ABRIS.includes(p.type));
  const champ=db.plots.filter(p=>p.type==='Plein champ');
  const autres=db.plots.filter(p=>!ABRIS.includes(p.type)&&p.type!=='Plein champ');
  shell('Mes parcelles','Serres et plein champ, chacun de son côté.',
    `<button class="primary-btn add-btn" id="addSerre">＋ Ajouter une serre ou un abri</button><button class="secondary-btn add-btn" id="addChamp">＋ Ajouter une parcelle de plein champ</button>`
    +plotSection('🏡 Serres et abris',abris,'Aucune serre enregistrée.')
    +plotSection('🌾 Plein champ',champ,'Aucune parcelle de plein champ.')
    +(autres.length?plotSection('Autres',autres,''):''));
  $('#addSerre').onclick=()=>openForm('plot','Serre');
  $('#addChamp').onclick=()=>openForm('plot','Plein champ');
  bindCards('plots');
}

function renderCrops(){
  shell('Mes cultures','Enregistre les espèces, variétés et dates clés.',`<button class="primary-btn add-btn" id="addCrop">＋ Ajouter une culture</button><div id="items">${db.crops.map(c=>card(c.name,`${c.variety||'Variété à préciser'} · ${c.plot||'Parcelle à préciser'}`,c.stage||'À renseigner',c.id)).join('')||empty('Aucune culture enregistrée. Tu pourras compléter cette partie quand tu le souhaites.')}</div>`);
  $('#addCrop').onclick=()=>openForm('crop');
  bindCards('crops');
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
  let a=db.tasks.filter(t=>currentFilter==='Toutes'||(currentFilter==='Terminées'?t.done:!t.done)).sort((x,y)=>(x.date||'').localeCompare(y.date||''));
  return a.map(t=>card(t.title,`${t.date||'Date à définir'} · ${t.crop||'Culture à préciser'} · ${t.plot||'Parcelle à préciser'}`,t.done?'Terminée':t.type||'Intervention',t.id)).join('')||empty('Aucune intervention dans cette catégorie.');
}

function renderAdvisor(){
  shell('Mon conseiller technique','Un espace pour préparer tes questions et centraliser les observations.',`<div class="notice">Le module de conseil personnalisé est prévu, mais il n’est pas encore connecté à un moteur IA. Les recommandations agronomiques ne seront activées qu’après connexion et ajout des données de ton exploitation.</div><div class="advisor-box"><h3>Préparer une question</h3><p>Note une observation ou une question technique. Tu pourras la reprendre lorsque le conseiller IA sera connecté.</p><textarea id="question" placeholder="Ex. : mes tomates commencent à pousser, quand prévoir le premier effeuillage ?"></textarea><button class="primary-btn add-btn" style="margin-top:10px" id="saveQuestion">Enregistrer ma question</button></div><div class="section"><h2 style="font:800 18px Manrope">Mes notes</h2><div id="notesList">${db.notes.map(n=>`<div class="list-card"><div><b>${esc(n.text)}</b><small>${new Date(n.date).toLocaleDateString('fr-FR')}</small></div></div>`).join('')||empty('Tes notes apparaîtront ici.')}</div></div>`);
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
  task:[['title','Intervention','select',['Faux semis','Préparation du sol','Semis','Plantation','Désherbage manuel','Désherbage mécanique','Taille','Ébourgeonnage','Effeuillage','Palissage','Irrigation','Fertilisation','Surveillance maladies / ravageurs','Récolte','Autre']],['date','Date prévue','date'],['type','Précision','text','Ex. : 1er passage, côté nord…'],['crop','Culture concernée','select',()=>['Non précisé',...db.crops.map(c=>c.name)]],['plot','Parcelle','select',()=>db.plots.map(p=>p.name)],['notes','Consignes / observations','textarea','Conditions, matériel, résultat…']]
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
  if(item)fields[type].forEach(([key])=>{$(`#formFields [name="${key}"]`).value=item[key]||'';});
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

function openDetail(type,id){
  let key=type,item=db[key].find(x=>x.id===id);
  if(!item)return;
  detailRef={type,id};
  $('#detailTitle').textContent=item.name||item.title;
  const labels={name:'Nom',title:'Intervention',type:'Type',area:'Surface',variety:'Variété',plot:'Parcelle',stage:'Stade',sow:'Semis',plant:'Plantation',date:'Date prévue',crop:'Culture',notes:'Notes',done:'Statut'};
  $('#detailBody').innerHTML=Object.entries(item).filter(([k])=>k!=='id').map(([k,v])=>`<div class="detail-line"><span>${labels[k]||k}</span>${esc(k==='done'?(v?'Terminée':'À faire'):v||'Non renseigné')}</div>`).join('');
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
