// Consultation et suivi staff des demandes de location publiques.
const ROLES = new Set(['president','vice_president','administrateur','gestionnaire_parc','comptable','staff_tm']);
const STATUTS = new Set(['En attente','En cours','Traité','Refusé']);
export default async function handler(req,res) {
  if (!['GET','PATCH'].includes(req.method)) { res.setHeader('Allow','GET, PATCH'); return res.status(405).end(); }
  const {SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY} = process.env;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY;
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i,'');
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !secret || !token) return res.status(401).json({error:'Session requise'});
  const base = SUPABASE_URL.replace(/\/$/,'');
  try {
    const auth = await fetch(base+'/auth/v1/user',{headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+token}});
    if (!auth.ok) return res.status(401).json({error:'Session requise'});
    const user = await auth.json();
    const headers = {apikey:secret,Authorization:'Bearer '+secret,'Content-Type':'application/json'};
    const profile = await fetch(base+'/rest/v1/staff?select=role,actif&auth_user_id=eq.'+encodeURIComponent(user.id)+'&limit=1',{headers});
    const staff = profile.ok ? (await profile.json())[0] : null;
    if (!staff || staff.actif !== true || !ROLES.has(staff.role)) return res.status(403).json({error:'Accès refusé'});
    let url = base+'/rest/v1/demandes_location';
    const opts = {headers};
    if (req.method === 'GET') url += '?select=*&order=created_at.desc&limit=200';
    else {
      if (staff.role === 'staff_tm') return res.status(403).json({error:'Accès en lecture seule'});
      const id = Number(req.body?.id), statut = req.body?.statut;
      if (!Number.isSafeInteger(id) || id < 1 || !STATUTS.has(statut)) return res.status(400).json({error:'Demande invalide'});
      url += '?id=eq.'+id;
      opts.method='PATCH'; opts.headers={...headers,Prefer:'return=representation'}; opts.body=JSON.stringify({statut});
    }
    const response=await fetch(url,opts);
    if (!response.ok) throw new Error('Données indisponibles');
    res.setHeader('Cache-Control','no-store'); return res.status(200).json({rows:await response.json()});
  } catch(e) { return res.status(500).json({error:'Impossible de charger les demandes de location'}); }
}
