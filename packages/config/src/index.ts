import { z } from "zod";

const releaseChannelSchema = z.enum(["alpha", "stable"]);
const environmentSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  APP_ENV: z.enum(["local", "staging", "production"]).default("local"),
  APP_VERSION: z.string().default("0.1.0-dev"),
  RELEASE_CHANNEL: releaseChannelSchema.default("alpha"),
  DEMO_MODE: z
    .string()
    .optional()
    .transform((value) => value === "true"),
  DEFAULT_TIMEZONE: z.string().default("America/Guatemala"),
  PORT: z.coerce.number().int().positive().default(3000),
  WORKER_PORT: z.coerce.number().int().positive().default(4000),
  DATABASE_URL: z.string().min(1).default("postgresql://postgres:postgres@localhost:5432/operator_inbox"),
  REDIS_URL: z.string().min(1).default("redis://localhost:6379"),
  OPENAI_API_KEY: z.string().optional(),
  OPENAI_BASE_URL: z.string().default("https://api.openai.com/v1"),
  OPENAI_MODEL: z.string().default("gpt-4.1-mini"),
  AUTH_SECRET: z.string().default("local-dev-auth-secret"),
  INTAKE_SHARED_SECRET: z.string().default("local-intake-secret"),
  NEXT_PUBLIC_APP_NAME: z.string().default("QuickLaunch Team Command Center"),
  NEXT_PUBLIC_PHASE_LABEL: z.string().default("Email-First Core"),
  NEXT_PUBLIC_APP_VERSION: z.string().default("0.1.0-dev"),
  NEXT_PUBLIC_RELEASE_CHANNEL: releaseChannelSchema.default("alpha"),
  SEED_DEMO_MODE: z
    .string()
    .optional()
    .transform((value) => value === "true")
});

function parseEnvironment(rawEnvironment: NodeJS.ProcessEnv) {
  return environmentSchema.parse(rawEnvironment);
}

export type RuntimeEnvironment = ReturnType<typeof parseEnvironment>;

export function getServerRuntimeConfig(rawEnvironment: NodeJS.ProcessEnv = process.env) {
  const environment = parseEnvironment(rawEnvironment);

  return {
    nodeEnv: environment.NODE_ENV,
    appEnv: environment.APP_ENV,
    appVersion: environment.APP_VERSION,
    releaseChannel: environment.RELEASE_CHANNEL,
    demoMode: environment.DEMO_MODE,
    defaultTimezone: environment.DEFAULT_TIMEZONE,
    port: environment.PORT,
    workerPort: environment.WORKER_PORT,
    databaseUrl: environment.DATABASE_URL,
    redisUrl: environment.REDIS_URL,
    openaiApiKey: environment.OPENAI_API_KEY,
    openaiBaseUrl: environment.OPENAI_BASE_URL,
    openaiModel: environment.OPENAI_MODEL,
    authSecret: environment.AUTH_SECRET,
    intakeSharedSecret: environment.INTAKE_SHARED_SECRET,
    seedDemoMode: environment.SEED_DEMO_MODE
  };
}

export function getPublicRuntimeConfig(rawEnvironment: NodeJS.ProcessEnv = process.env) {
  const environment = parseEnvironment(rawEnvironment);

  return {
    appName: environment.NEXT_PUBLIC_APP_NAME,
    phaseLabel: environment.NEXT_PUBLIC_PHASE_LABEL,
    appVersion: environment.NEXT_PUBLIC_APP_VERSION,
    releaseChannel: environment.NEXT_PUBLIC_RELEASE_CHANNEL
  };
}
