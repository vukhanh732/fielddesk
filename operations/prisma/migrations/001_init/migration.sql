-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateTable
CREATE TABLE "Sandbox" (
    "id" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "expires" TIMESTAMP(3) NOT NULL,
    "version" INTEGER NOT NULL DEFAULT 0,
    "data" JSONB NOT NULL,

    CONSTRAINT "Sandbox_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Assignment" (
    "id" TEXT NOT NULL,
    "sandbox" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "employee" TEXT NOT NULL,
    "reserved" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "issued" TIMESTAMP(3),
    "ended" TIMESTAMP(3),
    "condition" TEXT,

    CONSTRAINT "Assignment_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Lab" (
    "key" TEXT NOT NULL,
    "data" JSONB NOT NULL,

    CONSTRAINT "Lab_pkey" PRIMARY KEY ("key")
);

-- CreateIndex
CREATE UNIQUE INDEX "Sandbox_token_key" ON "Sandbox"("token");

-- CreateIndex
CREATE INDEX "Sandbox_expires_idx" ON "Sandbox"("expires");

-- AddForeignKey
ALTER TABLE "Assignment" ADD CONSTRAINT "Assignment_sandbox_fkey" FOREIGN KEY ("sandbox") REFERENCES "Sandbox"("id") ON DELETE CASCADE ON UPDATE CASCADE;

CREATE UNIQUE INDEX active_device ON "Assignment"(sandbox, tag) WHERE ended IS NULL;
