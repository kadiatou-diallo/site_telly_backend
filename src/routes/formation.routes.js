import { authenticate, requireAdmin } from '../middleware/auth.middleware.js';
import express from 'express';
import formationController from '../controllers/formation.controller.js';
import upload from '../middleware/upload.js';

const router = express.Router();

// Champs acceptés pour l'upload
const uploadFields = upload.fields([
  { name: 'image',          maxCount: 1  },
  { name: 'brochure',       maxCount: 1  },
  { name: 'imagesCarousel', maxCount: 10 }
]);

// ── PUBLIC ───────────────────────────────────────────────────
router.get('/',                      formationController.getAll);
router.get('/search',                formationController.search);
router.get('/slug/:slug',            formationController.getBySlug);
router.get('/categorie/:categorie',  formationController.getByCategorie);
router.get('/:id',                   formationController.getById);

// ── ADMIN ────────────────────────────────────────────────────
router.post('/', authenticate, requireAdmin, uploadFields, formationController.create);
router.put('/:id', authenticate, requireAdmin, uploadFields, formationController.update);
router.patch('/:id/toggle', authenticate, requireAdmin, formationController.toggleActivation);
router.delete('/:id', authenticate, requireAdmin, formationController.delete);

export default router;