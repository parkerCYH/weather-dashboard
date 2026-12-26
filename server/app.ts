import { OpenAPIHono } from "@hono/zod-openapi";
import { weatherRoutes } from "./modules/weather";
import { env } from "./shared/env";
import { migrationStatus } from "./shared/health";
import { AUTH_BASE_PATH, auth, loginServiceReachable } from "./modules/auth";
import { errorHandler } from "./shared/error-handler";

const app = new OpenAPIHono();

app.onError(errorHandler);

app.get("/api/v1/weather/health", async (c) =>
  c.json({
    status: "ok",
    commit: env.VERCEL_GIT_COMMIT_SHA ?? null,
    node: process.versions.node,
    ...(await migrationStatus()),
  }),
);

app.get(`${AUTH_BASE_PATH}/service`, async (c) => c.json({ reachable: await loginServiceReachable() }, 200));

app.on(["GET", "POST"], `${AUTH_BASE_PATH}/*`, (c) => auth.handler(c.req.raw));

app.route("/api/v1/weather", weatherRoutes);

export default app;
