import "@vibecodeapp/proxy"; // DO NOT REMOVE OTHERWISE VIBECODE PROXY WILL NOT WORK
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { auth } from "./auth";
import { adminRouter } from "./routes/admin";
import { adminSetupRouter } from "./routes/admin-setup";
import { sampleRouter } from "./routes/sample";
import { listingsRouter } from "./routes/listings";
import { usersRouter } from "./routes/users";

const app = new Hono<{
  Variables: {
    user: typeof auth.$Infer.Session.user | null;
    session: typeof auth.$Infer.Session.session | null;
  };
}>();

// CORS middleware
app.use(
  "*",
  cors({
    origin: (origin) => {
      if (!origin) return origin;
      const allowed = [
        "http://localhost",
        "http://127.0.0.1",
        ".vibecode.run",
        ".vibecodeapp.com",
        ".vibecode.dev",
        "vibecode.dev",
      ];
      if (allowed.some((p) => origin.includes(p))) return origin;
      return origin;
    },
    allowHeaders: ["Content-Type", "Authorization", "Cookie"],
    allowMethods: ["GET", "POST", "PUT", "DELETE", "PATCH", "OPTIONS"],
    exposeHeaders: ["Content-Length", "Set-Cookie"],
    credentials: true,
  })
);

// Logging
app.use("*", logger());

// Auth session middleware
app.use("*", async (c, next) => {
  const session = await auth.api.getSession({ headers: c.req.raw.headers });
  if (!session) {
    c.set("user", null);
    c.set("session", null);
    await next();
    return;
  }
  c.set("user", session.user);
  c.set("session", session.session);
  await next();
});

// Auth routes (Better Auth owns these responses - no envelope)
app.on(["GET", "POST"], "/api/auth/*", (c) => auth.handler(c.req.raw));

// Admin routes (require admin role - checked inside router)
app.route("/api/admin", adminRouter);

// Admin setup (no auth required - only for initial setup)
app.route("/api/admin-setup", adminSetupRouter);

// Listings and users routes
app.route("/api/listings", listingsRouter);
app.route("/api/users", usersRouter);

// Health check
app.get("/health", (c) => c.json({ status: "ok" }));

// Sample route
app.route("/api/sample", sampleRouter);

const port = Number(process.env.PORT) || 3000;

export default {
  port,
  fetch: app.fetch,
};
