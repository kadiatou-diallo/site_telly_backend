import { transporter } from '../services/email.service.js';
import { noter } from '../middleware/journal.middleware.js';
import express from 'express';
import prisma from '../config/database.js';
import { authenticate, requireAdminOrCoach, authorize } from '../middleware/auth.middleware.js';

const router = express.Router();
router.use(authenticate);

const echec = (res, e) => {
  console.error('❌ Suivi:', e);
  res.status(500).json({ success: false, message: 'Erreur serveur' });
};

// Envoyé chaque minute pendant qu'une leçon est à l'écran
router.post('/battement', async (req, res) => {
  try {
    const lessonId = String(req.body?.lessonId ?? '');
    if (req.user.role !== 'USER' || !lessonId) return res.json({ success: true });
    // Au plus une minute comptée par minute, même avec plusieurs onglets
    const recent = await prisma.tempsPasse.findFirst({
      where: { userId: req.user.id, lessonId: { not: '' }, dernier: { gt: new Date(Date.now() - 50000) } },
    });
    if (recent || !await prisma.courseLesson.findUnique({ where: { id: lessonId } })) {
      return res.json({ success: true });
    }
    const cle = { userId: req.user.id, lessonId, jour: new Date().toISOString().slice(0, 10) };
    await prisma.tempsPasse.upsert({
      where: { userId_lessonId_jour: cle },
      create: { ...cle, secondes: 60 },
      update: { secondes: { increment: 60 }, dernier: new Date() },
    });
    res.json({ success: true });
  } catch (e) { echec(res, e); }
});

router.get('/etudiants', requireAdminOrCoach, async (req, res) => {
  try {
    const [users, inscriptions, temps, lecons, rendus] = await Promise.all([
      prisma.user.findMany({ where: { role: 'USER' }, select: { id: true, nom: true, email: true } }),
      prisma.inscription.findMany({ select: { id: true, email: true, formation: true, status: true, telephone: true } }),
      prisma.tempsPasse.findMany(),
      prisma.courseLesson.findMany({ select: { id: true, titre: true, module: { select: { titre: true } } } }),
      prisma.lessonSubmission.findMany({ select: { inscriptionId: true, lessonId: true, status: true, note: true, feedback: true, updatedAt: true } }),
    ]);
    const semaine = new Date(Date.now() - 6 * 86400000).toISOString().slice(0, 10);

    const etudiants = users.map((u) => {
      const ins = inscriptions.find(i => i.email.toLowerCase() === u.email.toLowerCase());
      const lignes = temps.filter(t => t.userId === u.id).sort((a, b) => b.dernier - a.dernier);
      const surLecons = lignes.filter(t => t.lessonId);
      const travaux = rendus.filter(r => r.inscriptionId === ins?.id);
      const notes = travaux.filter(r => r.note !== null).map(r => r.note);
      const total = (liste) => liste.reduce((s, t) => s + t.secondes, 0);
      const actuelle = lecons.find(l => l.id === surLecons[0]?.lessonId);
      const valides = travaux.filter(r => r.status === 'APPROVED').length;
      const vues = new Set(surLecons.map(t => t.lessonId)).size;
      const moyenne = notes.length ? Math.round(notes.reduce((a, b) => a + b, 0) / notes.length * 10) / 10 : null;
      const detail = travaux.sort((a, b) => b.updatedAt - a.updatedAt).map((r) => {
        const l = lecons.find(x => x.id === r.lessonId);
        return { lecon: l?.titre, module: l?.module.titre, status: r.status, note: r.note, feedback: r.feedback, date: r.updatedAt };
      });
      const qualites = [
        total(lignes.filter(t => t.jour >= semaine)) >= 3600 && 'Régulier cette semaine',
        travaux.length >= 3 && 'Rend ses exercices',
        travaux.length >= 3 && valides / travaux.length >= 0.8 && 'Travail de qualité',
        vues >= 5 && 'Avance bien',
      ].filter(Boolean);
      return {
        points: valides * 10 + travaux.length * 3 + vues * 2 + Math.floor(total(lignes) / 3600) + Math.round(moyenne ?? 0),
        qualites, detail, dernierRendu: detail[0]?.date ?? null,
        id: u.id, nom: u.nom, email: u.email,
        formation: ins?.formation ?? null, status: ins?.status ?? null,
        tempsTotal: total(lignes),
        temps7jours: total(lignes.filter(t => t.jour >= semaine)),
        telephone: ins?.telephone ?? null,
        derniereActivite: [lignes[0]?.dernier, detail[0]?.date].filter(Boolean).sort((a, b) => b - a)[0] ?? null,
        module: actuelle?.module.titre ?? null,
        lecon: actuelle?.titre ?? null,
        leconsVues: vues,
        leconsTotal: lecons.length,
        exercicesRendus: travaux.length,
        exercicesValides: valides,
        moyenne,
      };
    });

    // ?email= : une fiche · ?tri=recents : derniers connectés · sinon top 50
    const { email, tri } = req.query;
    let choix;
    if (email) {
      choix = etudiants.filter(e => e.email.toLowerCase() === String(email).toLowerCase());
    } else if (tri === 'recents') {
      choix = etudiants.filter(e => e.derniereActivite)
        .sort((a, b) => b.derniereActivite - a.derniereActivite).slice(0, 50);
    } else {
      choix = etudiants.filter(e => e.points > 0).sort((a, b) => b.points - a.points).slice(0, 50);
    }

    res.json({ success: true, etudiants: choix });
  } catch (e) { echec(res, e); }
});

// Message aux étudiants (un ou plusieurs). {prenom} est remplacé.
router.post('/message', authorize('ADMIN', 'COACH', 'SECRETAIRE'), async (req, res) => {
  try {
    const sujet = String(req.body?.sujet ?? '').trim();
    const message = String(req.body?.message ?? '').trim();
    const emails = Array.isArray(req.body?.emails) ? req.body.emails.slice(0, 50) : [];
    if (!sujet || !message || !emails.length) {
      return res.status(400).json({ success: false, message: 'Destinataires, sujet et message sont obligatoires' });
    }
    const users = await prisma.user.findMany({ where: { role: 'USER', email: { in: emails } }, select: { nom: true, email: true } });
    const html = (t) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>');
    let envoyes = 0;
    const echecs = [];
    for (const u of users) {
      try {
        await transporter.sendMail({
          from: `"TellyTech Formation" <${process.env.EMAIL_USER}>`, to: u.email, subject: sujet,
          html: `<p>${html(message.replaceAll('{prenom}', u.nom.split(' ')[0]))}</p><p>L'équipe TellyTech</p>`,
        });
        envoyes += 1;
      } catch (e) { echecs.push(u.email); }
    }
    await noter({ adminId: req.user.id, adminNom: req.user.nom, action: `A envoyé « ${sujet} » à ${envoyes} étudiant(s)` });
    res.json({ success: true, envoyes, echecs });
  } catch (e) { echec(res, e); }
});

export default router;
