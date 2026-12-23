import { z } from "zod";

const optional = z.preprocess((value) => (value === "" ? undefined : value), z.string().optional());

export const env = z
  .object({
    DATABASE_URL: optional,
    KV_REST_API_URL: optional,
    KV_REST_API_TOKEN: optional,
    OPEN_METEO_URL: optional.pipe(z.url().optional()),
    SENTRY_DSN: optional,
    VERCEL_GIT_COMMIT_SHA: optional,
    VERCEL_ENV: optional,
    NODE_ENV: optional,
  })
  .parse(process.env);
