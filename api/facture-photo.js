// Images du parc pour le rendu des factures : relais limité aux sources connues.
export default async function handler(req,res) {
  if(req.method!=='GET')return res.status(405).end();
  let u, supabase;
  try {u=new URL(String(req.query?.url||''));supabase=new URL(process.env.SUPABASE_URL||'https://invalid.example');}catch(e){return res.status(400).end();}
  const allowed=u.protocol==='https:' && !u.username && !u.password && !u.port && ((u.hostname==='transport-manager.net' && u.pathname.startsWith('/assets/img/bus/')) || (u.hostname===supabase.hostname && u.pathname.startsWith('/storage/v1/object/public/parc-photos/')));
  if(!allowed)return res.status(400).end();
  try {
    const r=await fetch(u,{redirect:'manual',signal:AbortSignal.timeout(8000)}),type=(r.headers.get('content-type')||'').split(';')[0].trim().toLowerCase();
    const length=Number(r.headers.get('content-length')||0);
    if(!r.ok||!['image/jpeg','image/png','image/webp'].includes(type)||length>5_000_000)return res.status(502).end();
    const reader=r.body.getReader(), chunks=[];let total=0;
    for(;;){const {done,value}=await reader.read();if(done)break;total+=value.length;if(total>5_000_000){await reader.cancel();return res.status(502).end();}chunks.push(value);}
    res.setHeader('Content-Type',type);res.setHeader('Cache-Control','private, max-age=300');res.setHeader('X-Content-Type-Options','nosniff');return res.status(200).send(Buffer.concat(chunks));
  }catch(e){return res.status(502).end();}
}
