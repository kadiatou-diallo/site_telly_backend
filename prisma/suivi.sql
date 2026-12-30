CREATE TABLE IF NOT EXISTS "TempsPasse" (
  "id" SERIAL PRIMARY KEY, "userId" INTEGER NOT NULL, "lessonId" TEXT NOT NULL, "jour" TEXT NOT NULL,
  "secondes" INTEGER NOT NULL DEFAULT 0, "dernier" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE UNIQUE INDEX IF NOT EXISTS "TempsPasse_userId_lessonId_jour_key" ON "TempsPasse"("userId","lessonId","jour");
