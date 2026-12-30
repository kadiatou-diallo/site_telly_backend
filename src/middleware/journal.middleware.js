import prisma from '../config/database.js';

export const noter = async (entree) => {
  try { await prisma.historique.create({ data: entree }); }
  catch (e) { console.error('❌ Historique:', e.message); }
};

// Note « qui a fait quoi » après une action réussie.
// cible : d'où vient l'étudiant ('inscription' ou 'paiement')
export const journal = (action, cible = 'inscription') => async (req, res, next) => {
  let ins = null;
  try {
    const id = parseInt(req.params.inscriptionId ?? req.params.id);
    if (id && cible === 'inscription') ins = await prisma.inscription.findUnique({ where: { id } });
    if (id && cible === 'paiement') {
      ins = (await prisma.paiement.findUnique({ where: { id }, include: { inscription: true } }))?.inscription;
    }
  } catch (e) { console.error('❌ Historique:', e.message); }

  const envoyer = res.json.bind(res);
  res.json = (corps) => {
    if (res.statusCode >= 400) return envoyer(corps);
    // Écrit avant de répondre (sur Vercel, rien n'est garanti après la réponse)
    noter({
      adminId: req.user.id, adminNom: req.user.nom,
      action: cible === 'contenu' && (req.body?.titre || corps?.data?.titre)
        ? `${action} « ${req.body?.titre || corps.data.titre} »` : action,
      inscriptionId: ins?.id ?? null,
      etudiant: ins ? `${ins.prenom} ${ins.nom}` : null,
    }).then(() => envoyer(corps));
    return res;
  };
  next();
};
