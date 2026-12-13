// Liste minimale nécessaire à la création des factures de location.
export default async function handler(req, res) {
  if (req.method !== 'GET') return res.status(405).end();
  const { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } = process.env;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY;
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!SUPABASE_URL || !SUPABASE_PUBLISHABLE_KEY || !secret || !token) return res.status(401).json({error:'Session requise'});
  try {
    const base=SUPABASE_URL.replace(/\/$/,'');
    const auth=await fetch(base+'/auth/v1/user',{headers:{apikey:SUPABASE_PUBLISHABLE_KEY,Authorization:'Bearer '+token}});
    if(!auth.ok)return res.status(401).json({error:'Session requise'});
    const user=await auth.json();
    const headers={apikey:secret,Authorization:'Bearer '+secret};
    const profile=await fetch(base+'/rest/v1/staff?select=role,actif&auth_user_id=eq.'+encodeURIComponent(user.id)+'&limit=1',{headers});
    if(!profile.ok)return res.status(403).json({error:'Accès refusé'});
    const [staff]=await profile.json();
    if(!staff || staff.actif!==true || !['president','vice_president','administrateur','gestionnaire_parc'].includes(staff.role))return res.status(403).json({error:'Accès refusé'});
    const response=await fetch(base+'/rest/v1/membres?select=id,pseudo,entreprise,forfait&order=id.desc',{headers});
    if(!response.ok)throw Error('Lecture impossible');
    res.setHeader('Cache-Control','no-store'); return res.status(200).json({membres:await response.json()});
  } catch(e) { return res.status(500).json({error:'Lecture des membres impossible'}); }
}
