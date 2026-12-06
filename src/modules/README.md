# Feature Modules (`src/modules/`)

Each Chama Africa business domain is implemented as a self-contained NestJS module under `src/modules/<feature>/` only when its milestone begins (avoiding empty placeholder modules).

## Planned Domain Map

- **Identity & Access:** `auth`, `users`, `groups`, `memberships`, `roles` (roles & permissions)
- **Core Treasury & Savings:** `contributions`, `savings`, `accounts`, `accounting`
- **Credit & Group Programs:** `loans`, `table-banking`, `merry-go-round`, `welfare`, `investments`, `fundraising`, `fines`
- **Payments & Operations:** `payments`, `meetings`, `governance`, `notifications`
- **Observability & Intelligence:** `reports`, `analytics`, `audit-logs`

## Standard Feature Module Layout

```text
src/modules/<feature>/
├── <feature>.module.ts
├── <feature>.controller.ts
├── <feature>.service.ts
├── <feature>.service.spec.ts
└── dto/
    ├── create-<feature>.dto.ts
    └── update-<feature>.dto.ts
```

## Module Boundary Rules

1. Keep HTTP concerns in controllers and business/transactional rules in services.
2. Cross-module calls must go through another module's explicitly exported NestJS service (never importing private internals).
3. Shared cross-cutting guards, decorators, exceptions, DTOs, and interfaces live in `src/common/`.
4. Global infrastructure (config, database/Prisma, health) lives outside `src/modules/` in `src/config/`, `src/prisma/`, and `src/health/`.
