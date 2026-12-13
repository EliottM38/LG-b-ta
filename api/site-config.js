const CONTENT_KEYS = new Set([
  'site_popup', 'site_links_extra', 'site_discord', 'site_reglement',
  'site_brand', 'site_theme', 'site_navigation', 'site_seo', 'site_pages',
  'site_home', 'site_publication', 'site_studio_draft', 'site_history'
]);
const PRESIDENT_KEYS = new Set(['site_links', 'parc_sheet_urls']);
const PARC_KEYS = new Set(['parc_categories', 'parc_manual', 'parc_overrides', 'parc_ordre']);

async function staffFor(req) {
  const { SUPABASE_URL } = process.env;
  const publishable = process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY;
  const secret = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_KEY;
  const token = String(req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  if (!SUPABASE_URL || !publishable || !secret || !token) return null;
  const base = SUPABASE_URL.replace(/\/$/, '');
  const auth = await fetch(base + '/auth/v1/user', { headers: { apikey: publishable, Authorization: 'Bearer ' + token } });
  if (!auth.ok) return null;
  const user = await auth.json();
  const profile = await fetch(base + '/rest/v1/staff?select=role,actif&auth_user_id=eq.' + encodeURIComponent(user.id) + '&limit=1', { headers: { apikey: secret, Authorization: 'Bearer ' + secret } });
  if (!profile.ok) return null;
  const [staff] = await profile.json();
  return staff && staff.actif !== false ? { staff, base, secret } : null;
}

function canManage(role, key) {
  if (PRESIDENT_KEYS.has(key)) return ['president', 'vice_president', 'administrateur'].includes(role);
  if (PARC_KEYS.has(key)) return ['president', 'vice_president', 'administrateur', 'gestionnaire_parc'].includes(role);
  return CONTENT_KEYS.has(key) && ['president', 'vice_president', 'administrateur'].includes(role);
}

export default async function handler(req, res) {
  if (!['GET', 'PUT'].includes(req.method)) { res.setHeader('Allow', 'GET, PUT'); res.status(405).end(); return; }
  try {
    const ctx = await staffFor(req);
    if (!ctx) { res.status(401).json({ error: 'Session staff requise' }); return; }
    const key = String(req.method === 'GET' ? req.query.key : req.body?.key || '');
    if (!canManage(ctx.staff.role, key)) { res.status(403).json({ error: 'Accès refusé' }); return; }
    const headers = { apikey: ctx.secret, Authorization: 'Bearer ' + ctx.secret, 'Content-Type': 'application/json' };
    if (req.method === 'GET') {
      const r = await fetch(ctx.base + '/rest/v1/app_config?select=key,value&key=eq.' + encodeURIComponent(key) + '&limit=1', { headers });
      if (!r.ok) throw new Error('Lecture impossible');
      const [row] = await r.json();
      let value = null; try { value = row ? JSON.parse(row.value) : null; } catch (e) {}
      res.setHeader('Cache-Control', 'no-store'); res.status(200).json({ value }); return;
    }
    const value = req.body?.value;
    if (key === 'parc_ordre' && (!Array.isArray(value) || value.length > 10000 || value.some(id => typeof id !== 'string' || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) || new Set(value).size !== value.length)) { res.status(400).json({ error: 'Ordre du parc invalide' }); return; }
    const r = await fetch(ctx.base + '/rest/v1/app_config?on_conflict=key', { method: 'POST', headers: { ...headers, Prefer: 'resolution=merge-duplicates,return=minimal' }, body: JSON.stringify({ key, value: JSON.stringify(value) }) });
    if (!r.ok) throw new Error('Écriture impossible');
    res.status(204).end();
  } catch (e) { res.status(500).json({ error: 'Configuration du site impossible' }); }
}
