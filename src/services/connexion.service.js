import prisma from '../config/database.js';

// Note la dernière connexion (ligne sans leçon). Ne bloque jamais la connexion.
const vus = new Map();
export const noterConnexion = async (user) => {
  // au plus une écriture toutes les 2 minutes par étudiant
  if (user.role !== 'USER' || Date.now() - (vus.get(user.id) ?? 0) < 120000) return;
  vus.set(user.id, Date.now());
  try {
    const cle = { userId: user.id, lessonId: '', jour: new Date().toISOString().slice(0, 10) };
    await prisma.tempsPasse.upsert({ where: { userId_lessonId_jour: cle }, create: cle, update: { dernier: new Date() } });
  } catch (e) { console.error('❌ Connexion non notée:', e.message); }
};
