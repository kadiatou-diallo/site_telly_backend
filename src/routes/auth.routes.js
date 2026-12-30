import { connexionGoogle } from '../controllers/google.controller.js';
import { authenticate } from '../middleware/auth.middleware.js';
import { limiterConnexion } from '../middleware/limite.middleware.js';
import express from 'express';
import { login ,logout,verifyToken} from '../controllers/auth.controller.js';

const router = express.Router();

router.post('/login', limiterConnexion, login);
router.post('/google', connexionGoogle);
router.post('/logout', logout);

// 🔍 Vérifier si le token est valide (protégé)
router.get('/verify', authenticate, verifyToken);


export default router;