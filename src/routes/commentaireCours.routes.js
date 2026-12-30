import express from 'express';
import prisma from '../config/database.js';
import { authenticate, requireAdminOrCoach } from '../middleware/auth.middleware.js';

const router = express.Router();
router.use(authenticate);

const route = (fn) => async (req, res) => {
  try { await fn(req, res); }
  catch (e) {
    console.error('❌ Commentaire cours:', e);
    res.status(500).json({ success: false, message: 'Erreur serveur' });
  }
};

// Seul le nom est exposé, jamais l'email ni le téléphone
const public_ = (c, likes, userId) => ({
  id: c.id, nom: c.nom, contenu: c.contenu, parentId: c.parentId, createdAt: c.createdAt,
  equipe: c.role !== 'USER',
  jaime: likes.filter(l => l.commentaireId === c.id).length,
  aimeParMoi: likes.some(l => l.commentaireId === c.id && l.userId === userId),
  aMoi: c.userId === userId,
});

router.get('/lecons/:lessonId', route(async (req, res) => {
  const liste = await prisma.commentaireCours.findMany({ where: { lessonId: req.params.lessonId }, orderBy: { createdAt: 'asc' } });
  const likes = await prisma.likeCommentaire.findMany({ where: { commentaireId: { in: liste.map(c => c.id) } } });
  const tous = liste.map(c => public_(c, likes, req.user.id));
  res.json({
    success: true,
    commentaires: tous.filter(c => !c.parentId).map(c => ({ ...c, reponses: tous.filter(r => r.parentId === c.id) })),
  });
}));

router.post('/lecons/:lessonId', route(async (req, res) => {
  const contenu = String(req.body?.contenu ?? '').trim();
  const { lessonId } = req.params;
  if (!contenu || contenu.length > 1000) {
    return res.status(400).json({ success: false, message: 'Écrivez entre 1 et 1000 caractères' });
  }
  if (!await prisma.courseLesson.findUnique({ where: { id: lessonId } })) {
    return res.status(404).json({ success: false, message: 'Leçon introuvable' });
  }
  const recent = await prisma.commentaireCours.findFirst({
    where: { userId: req.user.id, createdAt: { gte: new Date(Date.now() - 15000) } },
  });
  if (recent) return res.status(429).json({ success: false, message: 'Patientez quelques secondes' });

  let parentId = null;
  if (req.body.parentId) {
    const parent = await prisma.commentaireCours.findUnique({ where: { id: parseInt(req.body.parentId) } });
    if (!parent || parent.lessonId !== lessonId) return res.status(404).json({ success: false, message: 'Commentaire introuvable' });
    parentId = parent.parentId ?? parent.id;
  }
  const c = await prisma.commentaireCours.create({
    data: { lessonId, contenu, parentId, userId: req.user.id, nom: req.user.nom, role: req.user.role },
  });
  res.status(201).json({ success: true, commentaire: public_(c, [], req.user.id) });
}));

router.post('/:id/jaime', route(async (req, res) => {
  const cle = { commentaireId: parseInt(req.params.id), userId: req.user.id };
  if (!await prisma.commentaireCours.findUnique({ where: { id: cle.commentaireId } })) {
    return res.status(404).json({ success: false, message: 'Commentaire introuvable' });
  }
  const retire = await prisma.likeCommentaire.deleteMany({ where: cle });
  if (!retire.count) await prisma.likeCommentaire.create({ data: cle });
  res.json({ success: true, aime: !retire.count });
}));

// L'auteur, un admin ou un coach peut supprimer
router.delete('/:id', route(async (req, res) => {
  const id = parseInt(req.params.id);
  const c = await prisma.commentaireCours.findUnique({ where: { id } });
  if (!c) return res.status(404).json({ success: false, message: 'Commentaire introuvable' });
  if (!['ADMIN', 'COACH'].includes(req.user.role) && c.userId !== req.user.id) {
    return res.status(403).json({ success: false, message: 'Accès refusé' });
  }
  const ids = (await prisma.commentaireCours.findMany({ where: { OR: [{ id }, { parentId: id }] } })).map(x => x.id);
  await prisma.likeCommentaire.deleteMany({ where: { commentaireId: { in: ids } } });
  await prisma.commentaireCours.deleteMany({ where: { id: { in: ids } } });
  res.json({ success: true });
}));

// Questions auxquelles l'équipe n'a pas encore répondu
router.get('/admin/sans-reponse', requireAdminOrCoach, route(async (req, res) => {
  const tous = await prisma.commentaireCours.findMany({ orderBy: { createdAt: 'asc' } });
  const repondues = new Set(tous.filter(c => c.parentId && c.role !== 'USER').map(c => c.parentId));
  res.json({ success: true, questions: tous.filter(c => !c.parentId && c.role === 'USER' && !repondues.has(c.id)) });
}));

export default router;
