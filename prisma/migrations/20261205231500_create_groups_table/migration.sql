-- CreateEnum
CREATE TYPE "group_type" AS ENUM ('SAVINGS', 'MERRY_GO_ROUND', 'TABLE_BANKING', 'WELFARE', 'INVESTMENT', 'HYBRID');

-- CreateEnum
CREATE TYPE "group_status" AS ENUM ('ACTIVE', 'INACTIVE', 'SUSPENDED', 'ARCHIVED');

-- CreateTable
CREATE TABLE "groups" (
    "id" UUID NOT NULL,
    "name" VARCHAR(150) NOT NULL,
    "code" VARCHAR(32) NOT NULL,
    "description" TEXT,
    "group_type" "group_type" NOT NULL DEFAULT 'SAVINGS',
    "is_registered" BOOLEAN NOT NULL DEFAULT false,
    "registration_number" VARCHAR(100),
    "registration_authority" VARCHAR(150),
    "registered_at" TIMESTAMPTZ(6),
    "location" VARCHAR(150),
    "currency" VARCHAR(3) NOT NULL DEFAULT 'KES',
    "status" "group_status" NOT NULL DEFAULT 'ACTIVE',
    "created_by_id" UUID NOT NULL,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "groups_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "groups_code_key" ON "groups"("code");

-- CreateIndex
CREATE UNIQUE INDEX "groups_registration_number_key" ON "groups"("registration_number");

-- CreateIndex
CREATE INDEX "idx_groups_created_by_id" ON "groups"("created_by_id");

-- CreateIndex
CREATE INDEX "idx_groups_status" ON "groups"("status");

-- CreateIndex
CREATE INDEX "idx_groups_type" ON "groups"("group_type");

-- CreateIndex
CREATE INDEX "idx_groups_name" ON "groups"("name");

-- CreateIndex
CREATE INDEX "idx_groups_created_at" ON "groups"("created_at");

-- AddForeignKey
ALTER TABLE "groups" ADD CONSTRAINT "groups_created_by_id_fkey" FOREIGN KEY ("created_by_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
