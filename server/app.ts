import { OpenAPIHono } from "@hono/zod-openapi";
import { weatherRoutes } from "./modules/weather/routes";
import { env } from "./shared/env";
import { errorHandler } from "./shared/error-handler";

const app = new OpenAPIHono();

app.onError(errorHandler);

app.get("/api/v1/weather/health", (c) => c.json({ status: "ok", commit: env.VERCEL_GIT_COMMIT_SHA ?? null }));

app.route("/api/v1/weather", weatherRoutes);

export default app;
