/* Outil temporaire : aucune sauvegarde des données reçues avant validation. */
(() => {
  'use strict';
  let rows = null, draft = null, called = false;
  const fields = [
    ['ref','Numéro de parc',true,['numero_parc','num_parc','numparc','numero','ref']],
    ['marque','Marque',true,['marque','constructeur','manufacturer']],
    ['modele','Modèle',true,['modele','model','nom_modele']],
    ['categorie','Catégorie',true,['gabarit','categorie','category','type']],
    ['moteur','Motorisation',false,['motorisation','moteur','energie']],
    ['annee','Année de mise en service',false,['annee','annee_mise_en_service','date_mise_en_service','mise_en_service']],
    ['places','Places',false,['places','nb_places']], ['portes','Portes',false,['nombre','portes','nb_portes']],
    ['clim','Climatisation / ventilation',false,['clim','climatisation']],
    ['accessibilite','Accessibilité',false,['accessibilite']], ['options','Options',false,['options']],
    ['conso','Consommation',false,['conso','consommation']], ['statut','Disponibilité',false,['statut','disponibilite']],
    ['retour','Date de retour',false,['fin_location','retour','date_retour']], ['etat_tech','État technique',false,['technique','etat_tech','etat_technique']], ['etat_int','État intérieur',false,['interieur','etat_int','etat_interieur']]
  ];
  const categories=['Minibus','Midibus','Standards','Articulés','BHNS','LE & Cars'];
  const statuses=['Disponible','Réservé','En location','En préparation','Aux ateliers','Indisponible'];
  const $id=id=>document.getElementById(id);
  const status=(msg,ok=false)=>{const el=$id('tm-once-status');el.textContent=msg;el.style.color=ok?'#166534':'#991b1b';};
  const str=v=>v==null?'':typeof v==='object'?JSON.stringify(v):String(v).trim();
  const keyName=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]/g,'');
  function entries(obj,prefix='',depth=0){if(!obj||typeof obj!=='object'||Array.isArray(obj)||depth>2)return [];return Object.entries(obj).flatMap(([k,v])=>{const path=prefix?prefix+'.'+k:k;return v && typeof v==='object'&&!Array.isArray(v)?entries(v,path,depth+1):[[path,v]];});}
  function value(obj,path){return path?path.split('.').reduce((v,k)=>v==null?undefined:v[k],obj):undefined;}
  function findRows(data, depth=0){if(Array.isArray(data))return data;if(!data||typeof data!=='object'||depth>3)return null;let empty=null;for(const key of ['data','vehicules','vehicles','results','items']){const result=findRows(data[key],depth+1);if(result?.length)return result;if(result)empty=result;}return empty;}
  function responseShape(data, depth=0){if(Array.isArray(data))return `tableau (${data.length})`;if(!data||typeof data!=='object'||depth>2)return typeof data;return '{'+Object.keys(data).slice(0,20).map(k=>`${k}: ${responseShape(data[k],depth+1)}`).join(', ')+'}';}
  function categoryRows(){
    if(!rows)return; draft=null;$id('tm-once-commit').disabled=true;
    const path=$id('tm-once-field-categorie').value;
    const vals=[...new Set(rows.map(r=>str(value(r,path))).filter(Boolean))].sort((a,b)=>a.localeCompare(b,'fr'));
    $id('tm-once-categories').innerHTML=vals.map((v,i)=>{const exact=categories.find(c=>keyName(c)===keyName(v))||'';return `<label style="display:block;margin:8px 0">Catégorie « ${escHtml(v)} » <select data-tm-category="${i}"><option value="">À associer</option>${categories.map(c=>`<option value="${escHtml(c)}" ${c===exact?'selected':''}>${escHtml(c)}</option>`).join('')}</select></label>`}).join('');
    $id('tm-once-categories').dataset.values=JSON.stringify(vals);
  }
  window.tmOnceRead=async function(){
    if(!canManagePublicSite())return status('Accès non autorisé.');
    if(called)return status('La lecture a déjà été tentée dans cette page.');
    called=true;$id('tm-once-read').disabled=true;status('Lecture en cours…',true);
    try{
      const response=await tmFetch('/api/v2/vehicules?parc=location&limit=1000');
      if(!response.ok)throw new Error('Lecture impossible (HTTP '+response.status+').');
      const data=await response.json();const list=findRows(data);
      if(!list||list.some(r=>!r||typeof r!=='object'||Array.isArray(r)))throw new Error('Format de réponse non reconnu : aucun import effectué. Structure : '+responseShape(data));
      if(!list.length)throw new Error('Aucun véhicule trouvé. Structure de la réponse : '+responseShape(data));
      const total=Number(data.total ?? data.total_count ?? data.meta?.total ?? data.pagination?.total);
      if(list.length>=1000||data.has_more===true||data.pagination?.has_more===true||data.pagination?.page_suivante===true||(Number.isFinite(total)&&total>list.length))throw new Error('Réponse potentiellement incomplète : aucun import effectué.');
      rows=list;const keys=[...new Set(list.flatMap(r=>entries(r).map(([k])=>k)))].sort();
      $id('tm-once-fields').innerHTML=fields.map(([id,label,required,aliases])=>{const match=keys.find(k=>aliases.some(a=>keyName(a)===keyName(k.split('.').pop())))||'';return `<label>${escHtml(label)}${required?' *':''}<select id="tm-once-field-${id}" style="display:block;width:100%" onchange="tmOnceMappingChanged('${id}')"><option value="">Non renseigné</option>${keys.map(k=>`<option value="${escHtml(k)}" ${k===match?'selected':''}>${escHtml(k)}</option>`).join('')}</select></label>`}).join('');
      $id('tm-once-mapping').hidden=false;categoryRows();status(`${list.length} véhicule(s) lus. Vérifiez les champs avant l’import.`,true);
    }catch(e){status(e.message||'Lecture impossible.');}
  };
  window.tmOnceMappingChanged=function(id){draft=null;$id('tm-once-commit').disabled=true;if(id==='categorie')categoryRows();};
  function build(){
    if(!rows)throw Error('Lisez d’abord les véhicules.');
    const paths=Object.fromEntries(fields.map(([id])=>[id,$id('tm-once-field-'+id).value]));
    for(const [id,label,required] of fields)if(required&&!paths[id])throw Error('Choisissez le champ : '+label+'.');
    const vals=JSON.parse($id('tm-once-categories').dataset.values||'[]');
    const map=Object.fromEntries(vals.map((v,i)=>[v,document.querySelector(`[data-tm-category="${i}"]`).value]));
    const existing=new Set(pubManualVehicles.map(v=>String(v.ref).trim().toLocaleLowerCase('fr'))),seen=new Set();let duplicates=0;
    const result=[];
    for(const source of rows){
      const raw=id=>str(value(source,paths[id])); const ref=raw('ref'),marque=raw('marque'),modele=raw('modele'); let categorie=map[raw('categorie')];
      if(source.bhns === true) categorie='BHNS'; else if(source.low_entry === true && !source.bhns) categorie='LE & Cars';
      if(!ref||!marque||!modele||!categorie)throw Error('Numéro, marque, modèle ou catégorie manquant : vérifiez les correspondances.');
      const refKey=ref.toLocaleLowerCase('fr');if(seen.has(refKey))throw Error('Numéro de parc répété dans les données reçues : '+ref+'.');seen.add(refKey);
      if(existing.has(refKey)){duplicates++;continue;}
      if(ref.length>80||marque.length>100||modele.length>100)throw Error('Un numéro, une marque ou un modèle dépasse la longueur autorisée.');
      const year=raw('annee');let annee='';if(year){const y=year.match(/(?:19|20)\d{2}/);if(!y)throw Error('Année non reconnue pour '+ref+' : '+year);annee=y[0];}
      const incoming=raw('statut'), libelle=str(source.statut_libelle); let statut=statuses.find(x=>keyName(x)===keyName(incoming))||'';
      if (['Atelier', "Atelier de l'alliance"].includes(libelle)) statut='Aux ateliers';
      else if(libelle==='En service') statut=str(source.locataire)?'En location':'Disponible';
      else if(!statut) statut=$id('tm-once-default-status').value;
      if(!statut)throw Error('Choisissez une disponibilité par défaut pour les statuts absents ou non reconnus.');
      const row={ref,marque,modele,categorie,statut,annee,retour:null,etat_tech:null,etat_int:null,publie:$id('tm-once-published').checked};
      for(const [key,max] of [['moteur',100],['places',30],['portes',30],['clim',100],['accessibilite',200],['options',500],['conso',100]]){const val=raw(key);if(val.length>max)throw Error('Le champ '+key+' est trop long pour '+ref+'.');row[key]=val;}
      if(source.options && typeof source.options==='object' && !Array.isArray(source.options)){
        const parts=[]; for(const [key,val] of Object.entries(source.options)){if(val===true)parts.push(key.replaceAll('_',' '));else if(val!==false && val!=null)throw Error('Option non reconnue pour '+ref+' : '+key);}
        row.options=parts.join(', '); if(row.options.length>500)throw Error('Options trop longues pour '+ref+'.');
      }
      if(source.accessibilite && typeof source.accessibilite==='object' && !Array.isArray(source.accessibilite)){
        const parts=[]; for(const [key,val] of Object.entries(source.accessibilite)){if(val===true)parts.push(key.replaceAll('_',' '));else if(val!==false && val!=null)throw Error('Accessibilité non reconnue pour '+ref+' : '+key);}
        row.accessibilite=parts.join(', '); if(row.accessibilite.length>200)throw Error('Accessibilité trop longue pour '+ref+'.');
      }
      const date=raw('retour');if(date){if(!/^\d{4}-\d{2}-\d{2}$/.test(date))throw Error('Date de retour non reconnue pour '+ref+'.');row.retour=date;}
      for(const k of ['etat_tech','etat_int']){const rawValue=raw(k);if(rawValue){const n=Number(rawValue);if(!Number.isInteger(n)||n<0||n>100)throw Error('État non reconnu pour '+ref+' : '+rawValue);row[k]=n;}}
      result.push(row);
    }
    result.sort((a,b)=>a.ref.localeCompare(b.ref,'fr',{numeric:true}));return {rows:result,duplicates};
  }
  window.tmOncePreview=async function(){
    try{await loadPubManualParc();draft=build();$id('tm-once-preview').innerHTML=`<p>${draft.rows.length} nouvelle(s) fiche(s), ${draft.duplicates} numéro(s) déjà présent(s) ignoré(s). ${draft.rows.filter(r=>!r.annee).length} année(s) manquante(s).</p><p>Vérifiez que le nombre correspond au parc attendu et contrôlez ces premières lignes :</p><ul>${draft.rows.slice(0,8).map(r=>`<li>${escHtml(r.ref)} — ${escHtml(r.marque)} ${escHtml(r.modele)} — ${escHtml(r.categorie)} — ${escHtml(r.annee||'année non renseignée')} — ${escHtml(r.statut)}</li>`).join('')}</ul>`; $id('tm-once-commit').disabled=!draft.rows.length;status('Vérification terminée.',true);}catch(e){draft=null;$id('tm-once-commit').disabled=true;status(e.message);}
  };
  window.tmOnceCommit=async function(){
    if(!canManagePublicSite()||!draft)return;
    try{await loadPubManualParc();const fresh=build();if(JSON.stringify(fresh)!==JSON.stringify(draft)){draft=null;$id('tm-once-commit').disabled=true;throw Error('Les données ou réglages ont changé : relancez la vérification.');}
      $id('tm-once-commit').disabled=true;const {error}=await sb.from('parc_vehicules').insert(fresh.rows);if(error)throw error;
      status(`${fresh.rows.length} véhicule(s) importé(s).`,true);draft=null;rows=null;await pubLoadModels();
    }catch(e){status('Import impossible : '+e.message);}
  };
  document.addEventListener('change',e=>{if(e.target.closest('#tm-once-mapping')){draft=null;$id('tm-once-commit').disabled=true;}});
})();
