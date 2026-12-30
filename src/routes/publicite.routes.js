import express from 'express';
import multer from 'multer';
import cloudinary from '../config/cloudinary.js';
import prisma from '../config/database.js';
import { authenticate, requireAdmin } from '../middleware/auth.middleware.js';

const router = express.Router();
router.use(authenticate);

// Vercel refuse les envois de plus de 4,5 Mo : pour une vidéo lourde, envoyer "mediaUrl"
const fichier = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 4 * 1024 * 1024 },
  fileFilter: (req, f, cb) => cb(null, /^(image\/(jpeg|png|webp)|video\/(mp4|webm))$/.test(f.mimetype)),
}).single('media');

const televerser = (f) => new Promise((ok, ko) => {
  cloudinary.uploader.upload_stream(
    { folder: 'publicites', resource_type: 'auto' },
    (e, r) => (e ? ko(e) : ok(r))
  ).end(f.buffer);
});

const route = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (e) {
    console.error('❌ Publicité:', e);
    res.status(e.code === 'P2025' ? 404 : 500).json({ success: false, message: 'Erreur publicité' });
  }
};

const donnees = (b) => ({
  ...(b.titre && { titre: b.titre }),
  ...(['IMAGE', 'VIDEO'].includes(b.type) && { type: b.type }),
  ...(/^https:\/\//.test(b.mediaUrl || '') && { mediaUrl: b.mediaUrl }),
  ...(b.texte !== undefined && { texte: b.texte || null }),
  ...(b.lien !== undefined && { lien: /^https:\/\//.test(b.lien) ? b.lien : null }),
  ...(b.dateDebut !== undefined && { dateDebut: b.dateDebut ? new Date(b.dateDebut) : null }),
  ...(b.dateFin !== undefined && { dateFin: b.dateFin ? new Date(b.dateFin) : null }),
  ...(b.active !== undefined && { active: String(b.active) === 'true' }),
});

// ── Étudiants ──
router.get('/actives', route(async (req, res) => {
  const maintenant = new Date();
  const publicites = await prisma.publicite.findMany({
    where: { active: true, AND: [
      { OR: [{ dateDebut: null }, { dateDebut: { lte: maintenant } }] },
      { OR: [{ dateFin: null }, { dateFin: { gte: maintenant } }] },
    ] },
  });
  res.json({ success: true, intervalleMinutes: 15, publicites });
}));

router.post('/:id/:evenement', route(async (req, res) => {
  const champ = { vue: 'vues', clic: 'clics' }[req.params.evenement];
  if (!champ) return res.status(404).json({ success: false });
  await prisma.publicite.update({ where: { id: parseInt(req.params.id) }, data: { [champ]: { increment: 1 } } });
  res.json({ success: true });
}));

// ── Admin ──
router.get('/', requireAdmin, route(async (req, res) => {
  res.json({ success: true, publicites: await prisma.publicite.findMany({ orderBy: { createdAt: 'desc' } }) });
}));

const enregistrer = route(async (req, res) => {
  const data = donnees(req.body || {});
  if (req.file) {
    const r = await televerser(req.file);
    Object.assign(data, { mediaUrl: r.secure_url, mediaPublicId: r.public_id, type: r.resource_type === 'video' ? 'VIDEO' : 'IMAGE' });
  }
  if (req.params.id) {
    const publicite = await prisma.publicite.update({ where: { id: parseInt(req.params.id) }, data });
    return res.json({ success: true, publicite });
  }
  if (!data.titre || !data.mediaUrl || !data.type) {
    return res.status(400).json({ success: false, message: 'Titre, type et média sont obligatoires (4 Mo maximum)' });
  }
  res.status(201).json({ success: true, publicite: await prisma.publicite.create({ data }) });
});

router.post('/', requireAdmin, fichier, enregistrer);
router.put('/:id', requireAdmin, fichier, enregistrer);
router.delete('/:id', requireAdmin, route(async (req, res) => {
  await prisma.publicite.delete({ where: { id: parseInt(req.params.id) } });
  res.json({ success: true });
}));

export default router;
