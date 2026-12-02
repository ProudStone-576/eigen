-- Pattern-drill settings (exam date). The app keeps working without this table
-- (the exam date just isn't saved) until it exists. Apply after 004_patterns.sql.

-- CreateTable
CREATE TABLE "PatternSettings" (
    "userId" TEXT NOT NULL,
    "examDate" TIMESTAMP(3),
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "PatternSettings_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "PatternSettings" ADD CONSTRAINT "PatternSettings_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

