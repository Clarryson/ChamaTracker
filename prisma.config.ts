import { existsSync } from 'node:fs';
import { defineConfig } from 'prisma/config';

for (const envFile of ['.env', '.env.local']) {
  if (existsSync(envFile)) {
    process.loadEnvFile(envFile);
  }
}

const migrationUrl = process.env.DIRECT_URL ?? process.env.DATABASE_URL;

export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: {
    path: 'prisma/migrations',
  },
  ...(migrationUrl
    ? {
        datasource: {
          url: migrationUrl,
        },
      }
    : {}),
});
