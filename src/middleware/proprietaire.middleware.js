import prisma from '../config/database.js';

const refuser = (res) => res.status(403).json({ success: false, message: 'Accès refusé' });

// Un étudiant ne voit que ses propres données ; l'admin voit tout
export const proprietaireEmail = (req, res, next) =>
  ['ADMIN', 'SECRETAIRE'].includes(req.user.role) ||
  req.params.email.toLowerCase() === req.user.email.toLowerCase()
    ? next() : refuser(res);

export const proprietaireRecu = async (req, res, next) => {
  if (['ADMIN', 'SECRETAIRE'].includes(req.user.role)) return next();
  try {
    const paiement = await prisma.paiement.findUnique({
      where: { id: parseInt(req.params.paiementId) },
      select: { inscriptionId: true },
    });
    return paiement && paiement.inscriptionId === req.user.inscriptionId ? next() : refuser(res);
  } catch {
    return refuser(res);
  }
};
