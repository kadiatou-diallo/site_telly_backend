import { noterConnexion } from '../services/connexion.service.js';
import { OAuth2Client } from 'google-auth-library';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { randomInt } from 'crypto';
import prisma from '../config/database.js';
import { buildUserResponse } from './auth.controller.js';
import { envoyerEmailInscription } from '../services/email.service.js';
import { noter } from '../middleware/journal.middleware.js';

const client = new OAuth2Client();

const connecter = async (res, user) => {
  await noterConnexion(user);
  const token = jwt.sign({ id: user.id, email: user.email, role: user.role }, process.env.JWT_SECRET, { expiresIn: '7d' });
  res.json({ success: true, token, user: await buildUserResponse(user) });
};

// POST /api/auth/google  { credential, + les champs du formulaire la première fois }
export const connexionGoogle = async (req, res) => {
  let profil;
  try {
    if (!process.env.GOOGLE_CLIENT_ID) throw new Error('GOOGLE_CLIENT_ID manquant');
    const ticket = await client.verifyIdToken({ idToken: req.body?.credential, audience: process.env.GOOGLE_CLIENT_ID });
    profil = ticket.getPayload();
    if (!profil.email_verified) throw new Error('Email non vérifié');
  } catch (e) {
    console.error('❌ Google:', e.message);
    return res.status(401).json({ success: false, message: 'Connexion Google refusée' });
  }

  try {
    const email = profil.email.toLowerCase();
    const memeEmail = { equals: email, mode: 'insensitive' };
    const user = await prisma.user.findFirst({ where: { email: memeEmail } });
    if (user) {
      if (user.role !== 'USER') {
        return res.status(403).json({ success: false, message: 'Les administrateurs se connectent avec leur mot de passe' });
      }
      return connecter(res, user);
    }

    let ins = await prisma.inscription.findFirst({ where: { email: memeEmail } });
    const prenom = req.body.prenom || profil.given_name || '';
    const nom    = req.body.nom    || profil.family_name || '';
    let formation = null;

    if (!ins) {
      const { telephone, formationId, universite, filiere, promotion } = req.body;
      if (formationId) formation = await prisma.formation.findUnique({ where: { id: parseInt(formationId) } });
      const unchk = String(universite || '').trim().toUpperCase() === 'UNCHK';

      // Première fois : le frontend affiche le formulaire à compléter
      if (!prenom || !nom || !telephone || !formation?.estActif || !universite || !filiere || (unchk && !promotion)) {
        return res.json({ success: true, incomplet: true, profil: { email, prenom, nom } });
      }
    }

    const code = randomInt(100000, 1000000).toString();
    const password = await bcrypt.hash(code, 10);
    const nouveau = !ins;

    const cree = await prisma.$transaction(async (tx) => {
      if (nouveau) {
        const { telephone, universite, filiere, promotion } = req.body;
        ins = await tx.inscription.create({ data: {
          prenom, nom, email, telephone, universite, filiere, promotion: promotion || null,
          formation: formation.titre, code, status: 'PENDING', montantInscription: 0,
        } });
      } else if (ins.status === 'PENDING') {
        await tx.inscription.update({ where: { id: ins.id }, data: { code } });
      }
      return tx.user.create({ data: {
        nom: `${ins.prenom} ${ins.nom}`, email: ins.email, role: 'USER', formation: ins.formation, cohorte: ins.cohorte,
        password: ins.status === 'PENDING' || !ins.code ? password : await bcrypt.hash(ins.code, 10),
      } });
    });

    if (nouveau) {
      await noter({ adminNom: 'Inscription en ligne', action: "S'est inscrit(e) avec Google", inscriptionId: ins.id, etudiant: cree.nom });
    }
    if (ins.status === 'PENDING') {
      try {
        await envoyerEmailInscription({ nomComplet: cree.nom, email: ins.email, formation: ins.formation, code, montantInscription: formation?.montantInscription });
      } catch (e) { console.error('❌ Email (non bloquant):', e.message); }
    }
    return connecter(res, cree);
  } catch (e) {
    console.error('❌ Google:', e);
    res.status(500).json({ success: false, message: 'Erreur lors de la connexion' });
  }
};
