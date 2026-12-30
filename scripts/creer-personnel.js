// node scripts/creer-personnel.js email code "Nom complet" COACH|SECRETAIRE|ADMIN
import 'dotenv/config';
import bcrypt from 'bcryptjs';
const { default: prisma } = await import('../src/config/database.js');

const [email, code, nom, role] = process.argv.slice(2);
if (!email || !code || !nom || !['COACH', 'SECRETAIRE', 'ADMIN'].includes(role)) {
  console.log('Usage : node scripts/creer-personnel.js email code "Nom" COACH|SECRETAIRE|ADMIN');
  process.exit(1);
}
const data = { nom, role, password: await bcrypt.hash(code, 10) };
await prisma.user.upsert({ where: { email: email.toLowerCase() }, create: { email: email.toLowerCase(), ...data }, update: data });
console.log('✅', role, nom, email);
await prisma.$disconnect();
