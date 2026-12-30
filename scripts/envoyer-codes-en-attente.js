// Pour les personnes déjà « en attente » : crée leur compte et envoie le code.
//   node scripts/envoyer-codes-en-attente.js            → liste seulement
//   node scripts/envoyer-codes-en-attente.js --envoyer  → crée et envoie
import 'dotenv/config';
import bcrypt from 'bcryptjs';
import { randomInt } from 'crypto';

const { default: prisma } = await import('../src/config/database.js');
const { envoyerEmailInscription } = await import('../src/services/email.service.js');

const envoyer = process.argv.includes('--envoyer');
const attente = await prisma.inscription.findMany({ where: { status: 'PENDING' } });

for (const i of attente) {
  if (await prisma.user.findUnique({ where: { email: i.email } })) continue;
  if (!envoyer) { console.log('À traiter :', i.email); continue; }
  try {
    const code = randomInt(100000, 1000000).toString();
    const formation = await prisma.formation.findFirst({ where: { titre: i.formation } });
    await envoyerEmailInscription({
      nomComplet: `${i.prenom} ${i.nom}`, email: i.email, formation: i.formation,
      code, montantInscription: formation?.montantInscription,
    });
    await prisma.$transaction([
      prisma.inscription.update({ where: { id: i.id }, data: { code, montantInscription: 0 } }),
      prisma.user.create({ data: {
        nom: `${i.prenom} ${i.nom}`, email: i.email, role: 'USER',
        password: await bcrypt.hash(code, 10), formation: i.formation,
      } }),
    ]);
    console.log('✅', i.email);
  } catch (e) {
    console.error('❌', i.email, e.message);
  }
}
await prisma.$disconnect();
process.exit(0);
