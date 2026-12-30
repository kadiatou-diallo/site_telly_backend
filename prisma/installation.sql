ALTER TYPE "Role" ADD VALUE IF NOT EXISTS 'SECRETAIRE';
-- Ajoute 4 tables. Ne modifie et ne supprime rien d'existant.
CREATE TABLE IF NOT EXISTS "Historique" (
  "id" SERIAL PRIMARY KEY, "adminId" INTEGER, "adminNom" TEXT NOT NULL, "action" TEXT NOT NULL,
  "inscriptionId" INTEGER, "etudiant" TEXT, "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS "Historique_createdAt_idx" ON "Historique"("createdAt");
CREATE TABLE IF NOT EXISTS "Publicite" (
  "id" SERIAL PRIMARY KEY, "titre" TEXT NOT NULL, "type" TEXT NOT NULL, "mediaUrl" TEXT NOT NULL,
  "mediaPublicId" TEXT, "texte" TEXT, "lien" TEXT, "dateDebut" TIMESTAMP(3), "dateFin" TIMESTAMP(3),
  "active" BOOLEAN NOT NULL DEFAULT true, "vues" INTEGER NOT NULL DEFAULT 0, "clics" INTEGER NOT NULL DEFAULT 0,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE TABLE IF NOT EXISTS "CommentaireCours" (
  "id" SERIAL PRIMARY KEY, "lessonId" TEXT NOT NULL, "userId" INTEGER NOT NULL, "nom" TEXT NOT NULL,
  "role" TEXT NOT NULL, "contenu" TEXT NOT NULL, "parentId" INTEGER,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS "CommentaireCours_lessonId_idx" ON "CommentaireCours"("lessonId");
CREATE INDEX IF NOT EXISTS "CommentaireCours_parentId_idx" ON "CommentaireCours"("parentId");
CREATE TABLE IF NOT EXISTS "LikeCommentaire" (
  "id" SERIAL PRIMARY KEY, "commentaireId" INTEGER NOT NULL, "userId" INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS "LikeCommentaire_commentaireId_userId_key" ON "LikeCommentaire"("commentaireId","userId");
CREATE TABLE IF NOT EXISTS "TempsPasse" (
  "id" SERIAL PRIMARY KEY, "userId" INTEGER NOT NULL, "lessonId" TEXT NOT NULL, "jour" TEXT NOT NULL,
  "secondes" INTEGER NOT NULL DEFAULT 0, "dernier" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX IF NOT EXISTS "TempsPasse_userId_lessonId_jour_key" ON "TempsPasse"("userId","lessonId","jour");
