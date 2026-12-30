// 5 échecs sur un même email → blocage 15 minutes.
// Gardé en mémoire : sur Vercel, chaque instance a son propre compteur.
const essais = new Map();
const MAX = 5;
const DUREE = 15 * 60 * 1000;

export const limiterConnexion = (req, res, next) => {
  const cle = String(req.body?.email ?? '').trim().toLowerCase();
  const maintenant = Date.now();
  let e = essais.get(cle);
  if (!e || maintenant > e.fin) e = { nombre: 0, fin: maintenant + DUREE };

  if (e.nombre >= MAX) {
    return res.status(429).json({ success: false, message: 'Trop de tentatives. Réessayez dans 15 minutes.' });
  }
  e.nombre += 1;
  essais.set(cle, e);
  res.on('finish', () => { if (res.statusCode < 400) essais.delete(cle); });
  next();
};
