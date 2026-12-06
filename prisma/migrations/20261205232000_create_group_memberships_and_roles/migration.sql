-- CreateEnum
CREATE TYPE "membership_status" AS ENUM ('PENDING', 'ACTIVE', 'SUSPENDED', 'EXITED', 'REMOVED');

-- CreateEnum
CREATE TYPE "group_role_code" AS ENUM ('GROUP_ADMIN', 'CHAIRPERSON', 'TREASURER', 'SECRETARY', 'LOAN_OFFICER', 'MEMBER');

-- CreateTable
CREATE TABLE "group_memberships" (
    "id" UUID NOT NULL,
    "group_id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "status" "membership_status" NOT NULL DEFAULT 'ACTIVE',
    "joined_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "exited_at" TIMESTAMPTZ(6),
    "exit_reason" VARCHAR(255),
    "invited_by_id" UUID,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "group_memberships_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "roles" (
    "id" UUID NOT NULL,
    "group_id" UUID,
    "code" "group_role_code",
    "slug" VARCHAR(64) NOT NULL,
    "name" VARCHAR(100) NOT NULL,
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT false,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "roles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "group_membership_roles" (
    "id" UUID NOT NULL,
    "membership_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "assigned_by_id" UUID,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(6),

    CONSTRAINT "group_membership_roles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "idx_group_memberships_group_user" ON "group_memberships"("group_id", "user_id");

-- CreateIndex
CREATE INDEX "idx_group_memberships_user_status" ON "group_memberships"("user_id", "status");

-- CreateIndex
CREATE INDEX "idx_group_memberships_group_status" ON "group_memberships"("group_id", "status");

-- CreateIndex
CREATE INDEX "idx_group_memberships_joined_at" ON "group_memberships"("joined_at");

-- CreateIndex
CREATE INDEX "idx_roles_code" ON "roles"("code");

-- CreateIndex
CREATE INDEX "idx_roles_is_system" ON "roles"("is_system");

-- CreateIndex
CREATE UNIQUE INDEX "uq_roles_group_slug" ON "roles"("group_id", "slug");

-- CreateIndex
CREATE INDEX "idx_membership_roles_membership_role" ON "group_membership_roles"("membership_id", "role_id");

-- CreateIndex
CREATE INDEX "idx_membership_roles_role_id" ON "group_membership_roles"("role_id");

-- AddForeignKey
ALTER TABLE "group_memberships" ADD CONSTRAINT "group_memberships_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_memberships" ADD CONSTRAINT "group_memberships_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_memberships" ADD CONSTRAINT "group_memberships_invited_by_id_fkey" FOREIGN KEY ("invited_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "roles" ADD CONSTRAINT "roles_group_id_fkey" FOREIGN KEY ("group_id") REFERENCES "groups"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_membership_roles" ADD CONSTRAINT "group_membership_roles_membership_id_fkey" FOREIGN KEY ("membership_id") REFERENCES "group_memberships"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_membership_roles" ADD CONSTRAINT "group_membership_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_membership_roles" ADD CONSTRAINT "group_membership_roles_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Enforce at most one non-terminated membership (PENDING, ACTIVE, SUSPENDED) per (group_id, user_id)
-- while preserving EXITED and REMOVED historical membership records.
CREATE UNIQUE INDEX "uq_group_memberships_active_user_group"
    ON "group_memberships"("group_id", "user_id")
    WHERE "status" IN ('PENDING', 'ACTIVE', 'SUSPENDED');

-- Ensure exit timestamp cannot precede join timestamp.
ALTER TABLE "group_memberships"
    ADD CONSTRAINT "chk_group_memberships_dates"
    CHECK ("exited_at" IS NULL OR "exited_at" >= "joined_at");

-- Enforce uniqueness for global/system roles where group_id IS NULL.
CREATE UNIQUE INDEX "uq_roles_system_slug"
    ON "roles"("slug")
    WHERE "group_id" IS NULL;

CREATE UNIQUE INDEX "uq_roles_system_code"
    ON "roles"("code")
    WHERE "group_id" IS NULL AND "code" IS NOT NULL;

-- Prevent duplicate active role assignments on the same membership while preserving history.
CREATE UNIQUE INDEX "uq_membership_roles_active"
    ON "group_membership_roles"("membership_id", "role_id")
    WHERE "revoked_at" IS NULL;
