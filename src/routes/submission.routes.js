import { journal } from '../middleware/journal.middleware.js';
import express from 'express';
import submissionController from '../controllers/submission.controller.js';
import { authenticate, requireAdminOrCoach } from '../middleware/auth.middleware.js';

const router = express.Router();

// ── Étudiant ──
router.post('/',        authenticate, submissionController.soumettreTD);         // ancienne route
router.post('/lesson',  authenticate, submissionController.soumettreLecon);      // nouvelle
router.get('/me',       authenticate, submissionController.getMesSoumissions);   // anciennes
router.get('/me/lessons', authenticate, submissionController.getMesLessonSoumissions); // nouvelles

// ── Admin / Coach ──
router.get('/stats', authenticate, requireAdminOrCoach,  submissionController.getStatistiquesSoumissions);
router.get('/', authenticate, requireAdminOrCoach,  submissionController.getToutesSoumissions);       // anciennes
router.get('/lessons', authenticate, requireAdminOrCoach,  submissionController.getToutesLessonSoumissions); // nouvelles

router.patch('/lessons/:id/valider', authenticate, requireAdminOrCoach, journal("A validé un exercice", "contenu"),  submissionController.validerLessonTD);
router.patch('/lessons/:id/rejeter', authenticate, requireAdminOrCoach, journal("A rejeté un exercice", "contenu"),  submissionController.rejeterLessonTD);
router.patch('/:id/valider', authenticate, requireAdminOrCoach, journal("A validé un exercice", "contenu"),  submissionController.validerTD);
router.patch('/:id/rejeter', authenticate, requireAdminOrCoach, journal("A rejeté un exercice", "contenu"), submissionController.rejeterTD);

export default router;