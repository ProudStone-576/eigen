-- Big patterns: progress per pattern, every drill/test answer, real-life notes.
-- Apply in Neon (SQL editor) before or right after deploying; the app keeps
-- working without these tables (the drill just isn't saved) until they exist.

-- CreateTable
CREATE TABLE "PatternProgress" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "patternId" TEXT NOT NULL,
    "status" "NodeStatus" NOT NULL DEFAULT 'UNKNOWN',
    "confusedWith" TEXT,
    "confusions" INTEGER NOT NULL DEFAULT 0,
    "run" INTEGER NOT NULL DEFAULT 0,
    "automaticIn" TEXT[],
    "intervalDays" INTEGER NOT NULL DEFAULT 0,
    "reviewStreak" INTEGER NOT NULL DEFAULT 0,
    "dueAt" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PatternProgress_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PatternAttempt" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "orgId" TEXT,
    "itemId" TEXT NOT NULL,
    "source" TEXT NOT NULL,
    "kind" TEXT NOT NULL,
    "patternId" TEXT NOT NULL,
    "chosen" TEXT NOT NULL,
    "correct" BOOLEAN NOT NULL,
    "ms" INTEGER,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PatternAttempt_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PatternNote" (
    "id" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "orgId" TEXT,
    "patternId" TEXT NOT NULL,
    "day" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "verdict" TEXT NOT NULL,
    "feedback" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PatternNote_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "PatternProgress_userId_dueAt_idx" ON "PatternProgress"("userId", "dueAt");

-- CreateIndex
CREATE UNIQUE INDEX "PatternProgress_userId_patternId_key" ON "PatternProgress"("userId", "patternId");

-- CreateIndex
CREATE INDEX "PatternAttempt_userId_createdAt_idx" ON "PatternAttempt"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PatternAttempt_userId_itemId_idx" ON "PatternAttempt"("userId", "itemId");

-- CreateIndex
CREATE INDEX "PatternAttempt_orgId_createdAt_idx" ON "PatternAttempt"("orgId", "createdAt");

-- CreateIndex
CREATE INDEX "PatternNote_userId_createdAt_idx" ON "PatternNote"("userId", "createdAt");

-- CreateIndex
CREATE INDEX "PatternNote_orgId_createdAt_idx" ON "PatternNote"("orgId", "createdAt");

-- AddForeignKey
ALTER TABLE "PatternProgress" ADD CONSTRAINT "PatternProgress_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatternAttempt" ADD CONSTRAINT "PatternAttempt_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PatternNote" ADD CONSTRAINT "PatternNote_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

