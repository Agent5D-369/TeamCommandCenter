Copy-Item .env.example .env -ErrorAction SilentlyContinue
corepack enable
pnpm install
pnpm db:generate
