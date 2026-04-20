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
import { ratingsRouter } from "./routes/ratings";
import { sendPushNotifications } from "./lib/notifications";
import Stripe from "stripe";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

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
      return null;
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
app.route("/api/ratings", ratingsRouter);

// Health check
app.get("/health", (c) => c.json({ status: "ok" }));

// Sample route
app.route("/api/sample", sampleRouter);

// Stripe checkout HTML page — served to mobile WebView
app.get("/api/stripe/checkout", (c) => {
  const clientSecret = c.req.query("clientSecret") ?? "";
  const publishableKey = c.req.query("publishableKey") ?? "";
  const amount = c.req.query("amount") ?? "0";
  const title = c.req.query("title") ?? "Payment";

  const html = `<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">
  <script src="https://js.stripe.com/v3/"></script>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; }
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; background: #f8f9fa; min-height: 100vh; display: flex; flex-direction: column; }
    .header { background: #fff; padding: 20px 20px 16px; border-bottom: 1px solid #e9ecef; }
    .header h2 { font-size: 18px; font-weight: 700; color: #1a1a2e; }
    .header p { font-size: 13px; color: #6c757d; margin-top: 4px; }
    .amount { font-size: 28px; font-weight: 800; color: #00b4a0; margin-top: 6px; }
    .content { padding: 20px; flex: 1; }
    #payment-element { background: #fff; border-radius: 12px; padding: 16px; border: 1px solid #e9ecef; }
    #error-message { color: #dc3545; font-size: 13px; margin-top: 12px; padding: 10px 14px; background: #fff5f5; border-radius: 8px; display: none; }
    .pay-btn { display: block; width: 100%; margin-top: 20px; padding: 16px; background: linear-gradient(135deg, #ff6b35, #e55a00); color: #fff; font-size: 17px; font-weight: 800; border: none; border-radius: 28px; cursor: pointer; }
    .pay-btn:disabled { opacity: 0.6; cursor: not-allowed; }
    .secure { text-align: center; font-size: 11px; color: #adb5bd; margin-top: 12px; }
    .success { display: none; flex-direction: column; align-items: center; justify-content: center; flex: 1; padding: 40px; text-align: center; }
    .success h2 { font-size: 24px; font-weight: 800; color: #00b4a0; margin-top: 16px; }
    .success p { color: #6c757d; margin-top: 8px; }
  </style>
</head>
<body>
  <div id="main">
    <div class="header">
      <h2>Complete your payment</h2>
      <p>${title.replace(/</g, '&lt;').replace(/>/g, '&gt;')}</p>
      <div class="amount">$${parseFloat(amount).toFixed(2)}</div>
    </div>
    <div class="content">
      <div id="payment-element"></div>
      <div id="error-message"></div>
      <button class="pay-btn" id="pay-button">Authorize $${parseFloat(amount).toFixed(2)}</button>
      <p class="secure">🔒 Secured by Stripe · Card held in escrow until pickup confirmed</p>
    </div>
  </div>
  <div class="success" id="success-view">
    <div style="font-size:64px">✅</div>
    <h2>Payment authorized!</h2>
    <p>Your card is held in escrow. You'll only be charged when pickup is confirmed.</p>
  </div>
  <script>
    const stripe = Stripe(${JSON.stringify(publishableKey)});
    const elements = stripe.elements({ clientSecret: ${JSON.stringify(clientSecret)}, appearance: { theme: 'stripe', variables: { colorPrimary: '#00b4a0', borderRadius: '10px' } } });
    const paymentElement = elements.create('payment');
    paymentElement.mount('#payment-element');

    const btn = document.getElementById('pay-button');
    const errEl = document.getElementById('error-message');

    btn.addEventListener('click', async () => {
      btn.disabled = true;
      btn.textContent = 'Authorizing\u2026';
      errEl.style.display = 'none';

      const { error, paymentIntent } = await stripe.confirmPayment({
        elements,
        redirect: 'if_required',
        confirmParams: { return_url: window.location.href }
      });

      if (error) {
        errEl.textContent = error.message;
        errEl.style.display = 'block';
        btn.disabled = false;
        btn.textContent = 'Authorize $${parseFloat(amount).toFixed(2)}';
      } else if (paymentIntent && (paymentIntent.status === 'requires_capture' || paymentIntent.status === 'succeeded')) {
        document.getElementById('main').style.display = 'none';
        document.getElementById('success-view').style.display = 'flex';
        if (window.ReactNativeWebView) {
          window.ReactNativeWebView.postMessage(JSON.stringify({ success: true, paymentIntentId: paymentIntent.id }));
        }
      }
    });
  </script>
</body>
</html>`;

  return c.html(html);
});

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

// Background job: auto-apply no-show penalty after 24h dispute window expires
setInterval(async () => {
  try {
    const cutoff = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const expired = await prisma.listing.findMany({
      where: { status: "no_show_pending", noShowReportedAt: { lte: cutoff } },
      select: {
        id: true,
        title: true,
        currentBid: true,
        stripePaymentIntentId: true,
        sellerId: true,
        winnerId: true,
        seller: { select: { pushToken: true } },
        bids: { orderBy: { amount: "desc" as const }, take: 1, include: { bidder: { select: { id: true, pushToken: true } } } },
      },
    });

    for (const listing of expired) {
      const bid = listing.currentBid ?? 0;
      const penaltyAmountCents = Math.round(bid * 0.10 * 100);
      const sellerCredit = Math.round(bid * 0.05 * 100) / 100;
      const buyerToken = listing.bids[0]?.bidder.pushToken;

      // Partial Stripe capture — captures only the penalty; remainder is automatically refunded
      if (listing.stripePaymentIntentId) {
        try {
          const pi = await stripe.paymentIntents.retrieve(listing.stripePaymentIntentId);
          if (pi.status === "requires_capture") {
            await stripe.paymentIntents.capture(listing.stripePaymentIntentId, { amount_to_capture: penaltyAmountCents });
          }
        } catch (err) {
          console.error("[no-show-job] stripe capture failed:", err);
        }
      }

      await Promise.all([
        prisma.listing.update({ where: { id: listing.id }, data: { status: "no_show", stripePaymentIntentId: null } }),
        prisma.user.update({ where: { id: listing.sellerId }, data: { balance: { increment: sellerCredit } } }),
      ]);

      const notifications: Array<{ token: string; title: string; body: string; data: Record<string, string> }> = [];
      if (listing.seller.pushToken) notifications.push({ token: listing.seller.pushToken, title: "No-show confirmed", body: `$${sellerCredit.toFixed(2)} penalty credit added to your balance.`, data: { listingId: listing.id, type: "no_show_confirmed" } });
      if (buyerToken) notifications.push({ token: buyerToken, title: "No-show penalty applied", body: "A 10% no-show penalty was charged. The remaining 90% has been refunded to your card.", data: { listingId: listing.id, type: "no_show_penalty" } });
      if (notifications.length > 0) await sendPushNotifications(notifications);
    }
  } catch (err) {
    console.error("[no-show-job]", err);
  }
}, 10 * 60 * 1000);

export default {
  port,
  fetch: app.fetch,
};
