#!/usr/bin/env bash
set -euo pipefail

cp -n .env.example .env || true
corepack enable
pnpm install
pnpm db:generate
