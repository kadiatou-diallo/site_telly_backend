import { authorize } from '../middleware/auth.middleware.js';
import { journal } from '../middleware/journal.middleware.js';
import { authenticate, requireAdmin } from '../middleware/auth.middleware.js';
import { proprietaireEmail, proprietaireRecu } from '../middleware/proprietaire.middleware.js';
import express from 'express';
import { 
  getDashboardEtudiant,
  getPaiementsEnAttente,
  getPaiementsValides,
  validerPaiement,
  rejeterPaiement,
  getStatistiquesPaiements,
  telechargerRecu,
  getEtudiantsPaiementsNonPayes,
  envoyerRappelsPaiements,
  getStatistiquesDetailleesParMois,
  getStatistiquesParMois,
  getRevenusParMoisCalendaire,
  getDetailsEtudiant,
  getFormationsDisponibles,
  getCohortesDisponibles,
  enregistrerPaiementAdmin,   // 🆕
  ajouterMoisSupplementaire   // 🆕
} from '../controllers/paiement.controller.js';
import { getDashboardParMoisCalendaire } from '../controllers/paiement.dashboard.controller.js'; // 🆕
import {
  getRetards,
  envoyerRelancesEmail,
  marquerRelanceWhatsApp
} from '../controllers/paiement.retard.controller.js';

const router = express.Router();

// ========================================
// 🎓 ROUTES ÉTUDIANT (lecture seule)
// ========================================
router.get('/etudiant/:email/dashboard', authenticate, proprietaireEmail, getDashboardEtudiant);
router.get('/etudiant/recu/:paiementId', authenticate, proprietaireRecu, telechargerRecu);
// ❌ Supprimé : router.post('/etudiant/:email/demander', demanderPaiement);
//    L'étudiant ne peut plus faire de demande de paiement.

// ========================================
// 🔐 ROUTES ADMIN
// ========================================

// 🆕 Valider un mois EN UNE ACTION (crée + valide + envoie le reçu)
// POST /api/paiements/admin/etudiant/123/valider-mois
// body : { "mois": 3 }   ou   { "mois": 3, "montant": 25000 }
router.post('/admin/etudiant/:inscriptionId/valider-mois', authenticate, authorize('ADMIN', 'SECRETAIRE'), journal("A enregistré un paiement", "inscription"), enregistrerPaiementAdmin);

// 🆕 « Ajouter un mois » (ex : 7 → 8 mois), puis valider le nouveau mois
// POST /api/paiements/admin/etudiant/123/ajouter-mois
router.post('/admin/etudiant/:inscriptionId/ajouter-mois', authenticate, requireAdmin, journal("A ajouté un mois", "inscription"), ajouterMoisSupplementaire);

// 🆕 Dashboard par MOIS CALENDAIRE (étudiants actifs uniquement, mois en cours par défaut)
// GET /api/paiements/admin/dashboard-mois?mois=2026-09&formation=Marketing&cohorte=1
router.get('/admin/dashboard-mois', authenticate, authorize('ADMIN', 'SECRETAIRE'), getDashboardParMoisCalendaire);

// Anciennes demandes EN_ATTENTE (créées avant le changement) : à traiter puis la liste se vide
router.get('/admin/en-attente', authenticate, authorize('ADMIN', 'SECRETAIRE'), getPaiementsEnAttente);
router.post('/admin/valider/:id', authenticate, authorize('ADMIN', 'SECRETAIRE'), journal("A validé un paiement", "paiement"), validerPaiement);
router.post('/admin/rejeter/:id', authenticate, authorize('ADMIN', 'SECRETAIRE'), journal("A rejeté un paiement", "paiement"), rejeterPaiement);

router.get('/admin/valides', authenticate, authorize('ADMIN', 'SECRETAIRE'), getPaiementsValides);
router.get('/admin/stats', authenticate, requireAdmin, getStatistiquesPaiements);
router.get('/admin/stats-detaillees', authenticate, requireAdmin, getStatistiquesDetailleesParMois);
router.get('/admin/non-payes', authenticate, authorize('ADMIN', 'SECRETAIRE'), getEtudiantsPaiementsNonPayes);
router.post('/admin/rappels', authenticate, authorize('ADMIN', 'SECRETAIRE'), envoyerRappelsPaiements);

// Avec filtres ?formation=Web%20Development
// 📊 Vue par mois avec filtres (mois RELATIF, ex: "Mois 3" de chaque étudiant)
// GET /api/paiements/admin/stats-mois?formation=Marketing&cohorte=1
router.get('/admin/stats-mois', authenticate, requireAdmin, getStatistiquesParMois);

// 📊 Vue par MOIS CALENDAIRE réel (ex: "Février 2026"), toutes cohortes
// et dates de démarrage confondues. Répond à "combien j'ai reçu en Février 2026 ?"
// GET /api/paiements/admin/stats-mois-calendaire?formation=Marketing&cohorte=1
router.get('/admin/stats-mois-calendaire', authenticate, requireAdmin, getRevenusParMoisCalendaire);

// 👤 Détails d'un étudiant (écran de l'assistante : tous les mois + statut + peutValider)
// GET /api/paiements/admin/etudiant/123
router.get('/admin/etudiant/:id', authenticate, authorize('ADMIN', 'SECRETAIRE'), getDetailsEtudiant);

// 📋 Listes de référence pour les filtres
// GET /api/paiements/admin/formations
router.get('/admin/formations', authenticate, authorize('ADMIN', 'SECRETAIRE'), getFormationsDisponibles);

// GET /api/paiements/admin/cohortes?formation=Marketing
router.get('/admin/cohortes', authenticate, authorize('ADMIN', 'SECRETAIRE'), getCohortesDisponibles);
// 🔔 Relances des étudiants en retard
router.get('/admin/retards', authenticate, authorize('ADMIN', 'SECRETAIRE'), getRetards);
router.post('/admin/retards/email', authenticate, authorize('ADMIN', 'SECRETAIRE'), envoyerRelancesEmail);
router.post('/admin/retards/:inscriptionId/whatsapp', authenticate, authorize('ADMIN', 'SECRETAIRE'), marquerRelanceWhatsApp);

export default router;