import express from 'express';
import prisma from '../config/database.js';
import { authenticate, requireAdmin } from '../middleware/auth.middleware.js';

const router = express.Router();
router.use(authenticate, requireAdmin);

// Début de la période (Dakar = UTC)
const depuis = (periode) => {
  const d = new Date();
  d.setUTCHours(0, 0, 0, 0);
  if (periode === 'semaine') d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  if (periode === 'mois') d.setUTCDate(1);
  return d;
};

const echec = (res, e) => {
  console.error('❌ Historique:', e);
  res.status(500).json({ success: false, message: 'Erreur serveur' });
};

// GET /api/historique?page=1&adminId=3
router.get('/', async (req, res) => {
  try {
    const page = Math.max(parseInt(req.query.page) || 1, 1);
    const where = req.query.adminId ? { adminId: parseInt(req.query.adminId) } : {};
    const [total, actions] = await Promise.all([
      prisma.historique.count({ where }),
      prisma.historique.findMany({ where, orderBy: { createdAt: 'desc' }, skip: (page - 1) * 50, take: 50 }),
    ]);
    res.json({ success: true, total, page, actions });
  } catch (e) { echec(res, e); }
});

// GET /api/historique/stats?periode=jour|semaine|mois
router.get('/stats', async (req, res) => {
  try {
    const periode = ['jour', 'semaine', 'mois'].includes(req.query.periode) ? req.query.periode : 'jour';
    const createdAt = { gte: depuis(periode) };
    const [inscrits, validations] = await Promise.all([
      prisma.inscription.findMany({
        where: { createdAt }, orderBy: { createdAt: 'desc' },
        select: { id: true, prenom: true, nom: true, telephone: true, formation: true, status: true, mode: true, createdAt: true },
      }),
      prisma.historique.count({ where: { createdAt, action: "A validé l'inscription" } }),
    ]);
    const valides = inscrits.filter(i => i.status === 'VALIDATED');
    res.json({
      success: true,
      periode,
      stats: {
        nouveaux:     inscrits.length,
        enAttente:    inscrits.length - valides.length,
        validesPayants: valides.filter(i => i.mode !== 'GRATUIT').length,
        gratuits:     valides.filter(i => i.mode === 'GRATUIT').length,
        validationsFaites: validations,
      },
      inscrits,
    });
  } catch (e) { echec(res, e); }
});

export default router;
