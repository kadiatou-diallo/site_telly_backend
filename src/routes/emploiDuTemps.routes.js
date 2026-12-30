import { authorize } from '../middleware/auth.middleware.js';
// src/routes/emploiDuTemps.routes.js
import express from "express";
import {
  getEmploiDuTemps,
  getAllEmploiDuTemps,
  createCreneaux,
  createBulkCreneaux,
  updateCreneau,
  deleteCreneau,
  deleteByFormation,
} from "../controllers/emploiDuTemps.controller.js";

import { authenticate, requireAdminOrCoach, requireValide } from '../middleware/auth.middleware.js';

const router = express.Router();

// ─────────────────────────────────────────────
// ROUTES ÉTUDIANTS (connectés)
// ─────────────────────────────────────────────

// GET /api/emploie?formation=dev-web&cohorte=Cohorte+1
router.get("/", authenticate, requireValide, getEmploiDuTemps);

// ─────────────────────────────────────────────
// ROUTES ADMIN
// ─────────────────────────────────────────────

// GET /api/emploie/all?formation=dev-web&page=1&limit=50
router.get("/all", authenticate, authorize('ADMIN', 'COACH', 'SECRETAIRE'), getAllEmploiDuTemps);

// POST /api/emploie
// Body: { formation, cohorte, jour, heureDebut, heureFin, matiere, type, salle? }
router.post("/", authenticate, authorize('ADMIN'), createCreneaux);

// POST /api/emploie/bulk
// Body: { creneaux: [ { formation, cohorte, jour, heureDebut, heureFin, matiere, type, salle? }, ... ] }
router.post("/bulk",authenticate, authorize('ADMIN'), createBulkCreneaux);

// PUT /api/emploie/:id
router.put("/:id", authenticate,authorize('ADMIN'), updateCreneau);

// DELETE /api/emploie/:id
router.delete("/:id", authenticate, authorize('ADMIN'), deleteCreneau);

// DELETE /api/emploie/formation/:formation?cohorte=Cohorte+1
router.delete("/formation/:formation", authenticate, authorize('ADMIN'), deleteByFormation);

export default router;