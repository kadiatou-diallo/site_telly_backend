import { authorize } from '../middleware/auth.middleware.js';
import { journal } from '../middleware/journal.middleware.js';
import { authenticate, requireAdmin } from '../middleware/auth.middleware.js';
import express from 'express';
import {
  inscrireFormation,
  getInscriptionsPendantes,
  getInscriptionsValidees,
  validerInscription,
  modifierInscription,
  supprimerInscription,
  getStatistiques,
  marquerEtudiantInactif,
  reactiverEtudiant,
  inscrireGratuit,
} from '../controllers/inscription.controller.js';

const router = express.Router();

// ── PUBLIC ──────────────────────────────────────────────────
router.post('/inscrire', inscrireFormation);
router.post('/inscrire-gratuit', inscrireGratuit);

const admin = [authenticate, requireAdmin];
const secretariat = [authenticate, authorize('ADMIN', 'SECRETAIRE')];

// ── ADMIN ───────────────────────────────────────────────────
router.get('/admin/pending', secretariat, getInscriptionsPendantes);
router.get('/admin/validated', secretariat, getInscriptionsValidees);
router.get('/admin/stats', admin, getStatistiques);
router.post('/admin/valider/:id', secretariat, journal("A validé l'inscription"), validerInscription);

// ✅ NOUVEAU
router.put('/admin/:id', admin, journal("A modifié l'inscription"), modifierInscription);
router.delete('/admin/:id', admin, journal("A supprimé l'inscription"), supprimerInscription);

router.patch('/:id/marquer-inactif', admin, journal("A marqué inactif"), marquerEtudiantInactif);
router.patch('/:id/reactiver', admin, journal("A réactivé"), reactiverEtudiant);

export default router;