-- CreateEnum
CREATE TYPE "role_scope" AS ENUM ('PLATFORM', 'GROUP');

-- CreateEnum
CREATE TYPE "platform_role_code" AS ENUM ('PLATFORM_SUPER_ADMIN', 'PLATFORM_ADMIN', 'PLATFORM_SUPPORT', 'PLATFORM_AUDITOR');

-- DropForeignKey
ALTER TABLE "group_membership_roles" DROP CONSTRAINT "group_membership_roles_membership_id_fkey";

-- AlterTable
ALTER TABLE "roles" ADD COLUMN     "platform_code" "platform_role_code",
ADD COLUMN     "scope" "role_scope" NOT NULL DEFAULT 'GROUP';

-- AlterTable
ALTER TABLE "group_membership_roles" ADD COLUMN     "group_id" UUID NOT NULL;

-- CreateTable
CREATE TABLE "permissions" (
    "id" UUID NOT NULL,
    "key" VARCHAR(100) NOT NULL,
    "resource" VARCHAR(50) NOT NULL,
    "action" VARCHAR(50) NOT NULL,
    "scope" "role_scope" NOT NULL DEFAULT 'GROUP',
    "description" TEXT,
    "is_system" BOOLEAN NOT NULL DEFAULT true,
    "created_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMPTZ(6) NOT NULL,

    CONSTRAINT "permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "role_permissions" (
    "id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "permission_id" UUID NOT NULL,
    "granted_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "granted_by_id" UUID,

    CONSTRAINT "role_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "user_platform_roles" (
    "id" UUID NOT NULL,
    "user_id" UUID NOT NULL,
    "role_id" UUID NOT NULL,
    "assigned_by_id" UUID,
    "assigned_at" TIMESTAMPTZ(6) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revoked_at" TIMESTAMPTZ(6),

    CONSTRAINT "user_platform_roles_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "permissions_key_key" ON "permissions"("key");

-- CreateIndex
CREATE INDEX "idx_permissions_scope" ON "permissions"("scope");

-- CreateIndex
CREATE INDEX "idx_permissions_resource" ON "permissions"("resource");

-- CreateIndex
CREATE UNIQUE INDEX "uq_permissions_resource_action_scope" ON "permissions"("resource", "action", "scope");

-- CreateIndex
CREATE INDEX "idx_role_permissions_permission_id" ON "role_permissions"("permission_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_role_permissions_role_permission" ON "role_permissions"("role_id", "permission_id");

-- CreateIndex
CREATE INDEX "idx_user_platform_roles_user_role" ON "user_platform_roles"("user_id", "role_id");

-- CreateIndex
CREATE INDEX "idx_user_platform_roles_role_id" ON "user_platform_roles"("role_id");

-- CreateIndex
CREATE UNIQUE INDEX "uq_group_memberships_id_group" ON "group_memberships"("id", "group_id");

-- CreateIndex
CREATE INDEX "idx_roles_scope" ON "roles"("scope");

-- CreateIndex
CREATE INDEX "idx_roles_platform_code" ON "roles"("platform_code");

-- CreateIndex
CREATE INDEX "idx_membership_roles_group_id" ON "group_membership_roles"("group_id");

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_permission_id_fkey" FOREIGN KEY ("permission_id") REFERENCES "permissions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "role_permissions" ADD CONSTRAINT "role_permissions_granted_by_id_fkey" FOREIGN KEY ("granted_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "group_membership_roles" ADD CONSTRAINT "group_membership_roles_membership_id_group_id_fkey" FOREIGN KEY ("membership_id", "group_id") REFERENCES "group_memberships"("id", "group_id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_platform_roles" ADD CONSTRAINT "user_platform_roles_user_id_fkey" FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_platform_roles" ADD CONSTRAINT "user_platform_roles_role_id_fkey" FOREIGN KEY ("role_id") REFERENCES "roles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "user_platform_roles" ADD CONSTRAINT "user_platform_roles_assigned_by_id_fkey" FOREIGN KEY ("assigned_by_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- Enforce role scope invariants (PLATFORM roles have no group_id/group_code; GROUP roles have no platform_code).
ALTER TABLE "roles"
    ADD CONSTRAINT "chk_roles_scope_consistency"
    CHECK (
        ("scope" = 'PLATFORM' AND "group_id" IS NULL AND "code" IS NULL)
        OR ("scope" = 'GROUP' AND "platform_code" IS NULL)
    );

-- Prevent duplicate system platform role codes and duplicate active user platform role assignments.
CREATE UNIQUE INDEX "uq_roles_platform_code"
    ON "roles"("platform_code")
    WHERE "platform_code" IS NOT NULL;

CREATE UNIQUE INDEX "uq_user_platform_roles_active"
    ON "user_platform_roles"("user_id", "role_id")
    WHERE "revoked_at" IS NULL;

-- Prevent cross-group role leakage and platform-role assignment inside group_membership_roles.
CREATE OR REPLACE FUNCTION "enforce_group_membership_role_scope"()
RETURNS TRIGGER AS $$
DECLARE
    target_scope "role_scope";
    target_group_id UUID;
BEGIN
    SELECT "scope", "group_id"
      INTO target_scope, target_group_id
      FROM "roles"
     WHERE "id" = NEW."role_id";

    IF target_scope IS NULL THEN
        RAISE EXCEPTION 'Referenced role % does not exist', NEW."role_id";
    END IF;

    IF target_scope <> 'GROUP' THEN
        RAISE EXCEPTION 'Cannot assign PLATFORM-scoped role % to a group membership', NEW."role_id";
    END IF;

    IF target_group_id IS NOT NULL AND target_group_id <> NEW."group_id" THEN
        RAISE EXCEPTION 'Cross-group role leakage blocked: role % belongs to group %, not %',
            NEW."role_id", target_group_id, NEW."group_id";
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_enforce_group_membership_role_scope"
    BEFORE INSERT OR UPDATE OF "role_id", "group_id" ON "group_membership_roles"
    FOR EACH ROW
    EXECUTE FUNCTION "enforce_group_membership_role_scope"();

-- Ensure user_platform_roles only assigns PLATFORM-scoped roles.
CREATE OR REPLACE FUNCTION "enforce_user_platform_role_scope"()
RETURNS TRIGGER AS $$
DECLARE
    target_scope "role_scope";
BEGIN
    SELECT "scope"
      INTO target_scope
      FROM "roles"
     WHERE "id" = NEW."role_id";

    IF target_scope <> 'PLATFORM' THEN
        RAISE EXCEPTION 'Cannot assign non-PLATFORM role % in user_platform_roles', NEW."role_id";
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_enforce_user_platform_role_scope"
    BEFORE INSERT OR UPDATE OF "role_id" ON "user_platform_roles"
    FOR EACH ROW
    EXECUTE FUNCTION "enforce_user_platform_role_scope"();

-- Ensure role_permissions only pairs roles and permissions of matching scope (GROUP with GROUP, PLATFORM with PLATFORM).
CREATE OR REPLACE FUNCTION "enforce_role_permission_scope"()
RETURNS TRIGGER AS $$
DECLARE
    role_scope_val "role_scope";
    perm_scope_val "role_scope";
BEGIN
    SELECT "scope" INTO role_scope_val FROM "roles" WHERE "id" = NEW."role_id";
    SELECT "scope" INTO perm_scope_val FROM "permissions" WHERE "id" = NEW."permission_id";

    IF role_scope_val IS DISTINCT FROM perm_scope_val THEN
        RAISE EXCEPTION 'Scope mismatch: cannot grant % permission % to % role %',
            perm_scope_val, NEW."permission_id", role_scope_val, NEW."role_id";
    END IF;

    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER "trg_enforce_role_permission_scope"
    BEFORE INSERT OR UPDATE OF "role_id", "permission_id" ON "role_permissions"
    FOR EACH ROW
    EXECUTE FUNCTION "enforce_role_permission_scope"();
