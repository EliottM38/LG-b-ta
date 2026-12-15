import locations from '../lib/demandes-location.js';
import services from '../lib/demandes-services.js';
import photo from '../lib/facture-photo.js';
export default async function handler(req,res) {
  const handlers={location:locations,services,photo};
  const fn=handlers[req.query?.type];
  if(!fn)return res.status(404).json({error:'Service introuvable'});
  return fn(req,res);
}
