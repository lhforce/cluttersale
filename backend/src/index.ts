import "@vibecodeapp/proxy"; // DO NOT REMOVE OTHERWISE VIBECODE PROXY WILL NOT WORK
import { Hono } from "hono";
import { cors } from "hono/cors";
import { logger } from "hono/logger";
import { rateLimiter } from "hono-rate-limiter";
import { auth } from "./auth";
import { prisma } from "./prisma";
import { adminRouter } from "./routes/admin";
import { adminSetupRouter } from "./routes/admin-setup";
import { sampleRouter } from "./routes/sample";
import { listingsRouter } from "./routes/listings";
import { usersRouter } from "./routes/users";
import { sendPushNotifications } from "./lib/notifications";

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

// Strict rate limit for auth endpoints: 10 requests per minute per IP
app.use(
  "/api/auth/*",
  rateLimiter({
    windowMs: 60 * 1000,
    limit: 10,
    standardHeaders: "draft-6",
    keyGenerator: (c) => c.req.header("x-forwarded-for") ?? c.req.header("x-real-ip") ?? "unknown",
  })
);

// Moderate rate limit for write operations: 30 per minute per IP
app.use(
  "/api/*",
  rateLimiter({
    windowMs: 60 * 1000,
    limit: 30,
    standardHeaders: "draft-6",
    keyGenerator: (c) => c.req.header("x-forwarded-for") ?? c.req.header("x-real-ip") ?? "unknown",
    skip: (c) => c.req.method === "GET",
  })
);

// General rate limit for all requests: 200 per minute per IP
app.use(
  "*",
  rateLimiter({
    windowMs: 60 * 1000,
    limit: 200,
    standardHeaders: "draft-6",
    keyGenerator: (c) => c.req.header("x-forwarded-for") ?? c.req.header("x-real-ip") ?? "unknown",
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

// File upload endpoint (no auth required — mobile app handles context)
app.post("/api/upload", async (c) => {
  const formData = await c.req.formData();
  const file = formData.get("file");

  if (!file || !(file instanceof File)) {
    return c.json({ error: "No file provided" }, 400);
  }

  const storageForm = new FormData();
  storageForm.append("file", file);

  const response = await fetch("https://storage.vibecodeapp.com/v1/files/upload", {
    method: "POST",
    body: storageForm,
  });

  if (!response.ok) {
    const error = await response.json();
    return c.json({ error: (error as { error?: string }).error || "Upload failed" }, 500);
  }

  const result = await response.json() as { file: unknown };
  return c.json({ data: result.file });
});

// File delete endpoint
app.delete("/api/files/:id", async (c) => {
  const { id } = c.req.param();

  const response = await fetch(`https://storage.vibecodeapp.com/v1/files/${id}`, {
    method: "DELETE",
  });

  if (!response.ok) {
    return c.json({ error: "Delete failed" }, 500);
  }

  return c.json({ data: { success: true } });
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

// 404 handler
app.notFound((c) => c.json({ error: { message: "Not found", code: "NOT_FOUND" } }, 404));

// Global error handler — catches any unhandled exception from routes
app.onError((err, c) => {
  console.error(`[ERROR] ${c.req.method} ${c.req.path}`, err);
  const status = (err as { status?: number }).status;
  if (status && status >= 400 && status < 500) {
    return c.json({ error: { message: err.message, code: "CLIENT_ERROR" } }, status as 400);
  }
  return c.json({ error: { message: "Internal server error", code: "INTERNAL_ERROR" } }, 500);
});

const port = Number(process.env.PORT) || 3000;

// Background job: notify bidders when auction ends in ~1 hour
setInterval(async () => {
  try {
    const now = new Date();
    const in45min = new Date(now.getTime() + 45 * 60 * 1000);
    const in75min = new Date(now.getTime() + 75 * 60 * 1000);

    const endingSoon = await prisma.listing.findMany({
      where: { status: "live", endsAt: { gte: in45min, lte: in75min }, endingSoonNotified: false },
      include: {
        bids: { include: { bidder: { select: { id: true, pushToken: true } } } },
        seller: { select: { pushToken: true } },
      },
    });

    for (const listing of endingSoon) {
      const tokens = new Map<string, string>();
      if (listing.seller.pushToken) tokens.set(listing.sellerId, listing.seller.pushToken);
      for (const bid of listing.bids) {
        if (bid.bidder.pushToken) tokens.set(bid.bidderId, bid.bidder.pushToken);
      }
      if (tokens.size > 0) {
        await sendPushNotifications(
          Array.from(tokens.values()).map((token) => ({
            token,
            title: "Auction ending soon!",
            body: `"${listing.title}" ends in ~1 hour. Don't miss out!`,
            data: { listingId: listing.id, type: "ending_soon" },
          }))
        );
      }
      await prisma.listing.update({ where: { id: listing.id }, data: { endingSoonNotified: true } });
    }
  } catch (err) {
    console.error("[ending-soon-job]", err);
  }
}, 10 * 60 * 1000);

export default {
  port,
  fetch: app.fetch,
};
