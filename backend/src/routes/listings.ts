import { Hono } from "hono";
import type { Context, Next } from "hono";
import { prisma } from "../prisma";
import { auth } from "../auth";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { sendPushNotifications } from "../lib/notifications";
import Stripe from "stripe";

type Variables = {
  user: typeof auth.$Infer.Session.user | null;
  session: typeof auth.$Infer.Session.session | null;
};

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY!);

const listingsRouter = new Hono<{ Variables: Variables }>();

const requireAuth = async (c: Context<{ Variables: Variables }>, next: Next) => {
  const user = c.get("user");
  if (!user) return c.json({ error: { message: "Unauthorized", code: "UNAUTHORIZED" } }, 401);
  await next();
};

const listingDetailInclude = {
  seller: { select: { id: true, name: true, rating: true, completedDeals: true } },
  bids: {
    orderBy: { amount: "desc" as const },
    take: 20,
    include: { bidder: { select: { id: true, name: true, rating: true } } },
  },
} as const;

// GET /api/listings — browse live listings (public)
listingsRouter.get("/", async (c) => {
  const search = c.req.query("search") ?? "";
  const category = c.req.query("category") ?? "";
  const page = Math.max(1, parseInt(c.req.query("page") ?? "1"));
  const limit = Math.min(50, parseInt(c.req.query("limit") ?? "20"));

  const where: Record<string, unknown> = { status: "live" };

  if (search.trim()) {
    where.OR = [
      { title: { contains: search } },
      { description: { contains: search } },
    ];
  }
  if (category && category !== "all") {
    where.category = category;
  }

  const [listings, total] = await Promise.all([
    prisma.listing.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        seller: { select: { id: true, name: true, rating: true, completedDeals: true } },
        _count: { select: { bids: true } },
      },
    }),
    prisma.listing.count({ where }),
  ]);

  return c.json({ data: { listings, total, page, limit } });
});

// POST /api/listings — create listing (auth required)
listingsRouter.post(
  "/",
  requireAuth,
  zValidator(
    "json",
    z.object({
      title: z.string().min(1).max(100),
      description: z.string().max(1000).default(""),
      photos: z.array(z.string()).default([]),
      condition: z.enum(["new", "good", "used", "fair"]),
      category: z.enum(["furniture", "electronics", "clothes", "tools", "kitchen", "sports", "toys", "books", "other"]),
      pickupType: z.enum(["porch", "store", "publicSpot"]),
      pickupAddress: z.string().default(""),
      lat: z.number().default(0),
      lng: z.number().default(0),
      minBid: z.number().positive(),
      duration: z.number().int().min(1).max(168).default(24),
    })
  ),
  async (c) => {
    const user = c.get("user")!;
    const body = c.req.valid("json");
    const endsAt = new Date(Date.now() + body.duration * 60 * 60 * 1000);

    const listing = await prisma.listing.create({
      data: {
        title: body.title,
        description: body.description,
        photos: JSON.stringify(body.photos),
        condition: body.condition,
        category: body.category,
        pickupType: body.pickupType,
        pickupAddress: body.pickupAddress,
        lat: body.lat,
        lng: body.lng,
        sellerId: user.id,
        minBid: body.minBid,
        currentBid: null,
        status: "live",
        endsAt,
      },
      include: {
        seller: { select: { id: true, name: true, rating: true, completedDeals: true } },
      },
    });

    return c.json({ data: { listing } }, 201);
  }
);

// GET /api/listings/:id — single listing with bids (public, lazily ends auction)
listingsRouter.get("/:id", async (c) => {
  const { id } = c.req.param();

  const found = await prisma.listing.findUnique({
    where: { id },
    include: listingDetailInclude,
  });

  if (!found) {
    return c.json({ error: { message: "Listing not found", code: "NOT_FOUND" } }, 404);
  }

  // Lazily end auction if time has passed
  if (found.status === "live" && new Date() > found.endsAt) {
    const topBid = found.bids[0];
    const updated = await prisma.listing.update({
      where: { id },
      data: {
        status: "ended",
        winnerId: topBid?.bidderId ?? null,
      },
      include: listingDetailInclude,
    });
    return c.json({ data: { listing: updated } });
  }

  return c.json({ data: { listing: found } });
});

// POST /api/listings/:id/bids — place a bid (auth required)
listingsRouter.post(
  "/:id/bids",
  requireAuth,
  zValidator("json", z.object({ amount: z.number().positive() })),
  async (c) => {
    const user = c.get("user")!;
    const { id } = c.req.param();
    const { amount } = c.req.valid("json");

    const listing = await prisma.listing.findUnique({ where: { id } });
    if (!listing) return c.json({ error: { message: "Listing not found", code: "NOT_FOUND" } }, 404);
    if (listing.status !== "live") return c.json({ error: { message: "Listing is not accepting bids", code: "INVALID_STATUS" } }, 400);
    if (listing.sellerId === user.id) return c.json({ error: { message: "Cannot bid on your own listing", code: "FORBIDDEN" } }, 403);
    if (new Date() > listing.endsAt) return c.json({ error: { message: "Auction has ended", code: "AUCTION_ENDED" } }, 400);
    if (amount < listing.minBid) return c.json({ error: { message: `Bid must be at least $${listing.minBid}`, code: "BID_TOO_LOW" } }, 400);
    if (listing.currentBid !== null && amount <= listing.currentBid) return c.json({ error: { message: "Bid must be higher than current bid", code: "BID_TOO_LOW" } }, 400);

    const bid = await prisma.bid.create({
      data: { listingId: listing.id, bidderId: user.id, amount },
      include: { bidder: { select: { id: true, name: true, rating: true } } },
    });

    await prisma.listing.update({
      where: { id },
      data: { currentBid: amount },
    });

    // Notify previous highest bidder if there was one
    if (listing.currentBid !== null && listing.currentBid !== undefined) {
      const previousTopBid = await prisma.bid.findFirst({
        where: { listingId: id, bidderId: { not: user.id } },
        orderBy: { amount: "desc" },
        select: { bidderId: true },
      });
      if (previousTopBid) {
        const prevBidder = await prisma.user.findUnique({
          where: { id: previousTopBid.bidderId },
          select: { pushToken: true },
        });
        if (prevBidder?.pushToken) {
          await sendPushNotifications([{
            token: prevBidder.pushToken,
            title: "You've been outbid!",
            body: `Someone bid higher on "${listing.title}". Bid again to stay in the lead.`,
            data: { listingId: listing.id, type: "outbid" },
          }]);
        }
      }
    }

    return c.json({ data: { bid } }, 201);
  }
);

// POST /api/listings/:id/pay — create Stripe PaymentIntent (auth required)
listingsRouter.post("/:id/pay", requireAuth, async (c) => {
  const user = c.get("user")!;
  const { id } = c.req.param();

  const listing = await prisma.listing.findUnique({
    where: { id },
    select: {
      id: true,
      title: true,
      status: true,
      winnerId: true,
      currentBid: true,
      bids: { orderBy: { amount: "desc" as const }, take: 1, select: { bidderId: true } },
    },
  });

  if (!listing) return c.json({ error: { message: "Not found", code: "NOT_FOUND" } }, 404);
  if (listing.status !== "ended") return c.json({ error: { message: "Listing is not in ended state", code: "INVALID_STATUS" } }, 400);

  const winnerId = listing.winnerId ?? listing.bids[0]?.bidderId;
  if (winnerId !== user.id) return c.json({ error: { message: "Only the winner can pay", code: "FORBIDDEN" } }, 403);

  const subtotal = listing.currentBid ?? 0;
  const fee = Math.round(subtotal * 0.1 * 100) / 100;
  const total = Math.round((subtotal + fee) * 100); // in cents

  const paymentIntent = await stripe.paymentIntents.create({
    amount: total,
    currency: "usd",
    capture_method: "manual", // authorize now, capture only when pickup is confirmed (escrow)
    metadata: { listingId: String(id), userId: String(user.id) },
    description: `Clutter.sale: ${listing.title}`,
  });

  await prisma.listing.update({
    where: { id },
    data: { stripePaymentIntentId: paymentIntent.id },
  });

  return c.json({
    data: {
      clientSecret: paymentIntent.client_secret,
      publishableKey: process.env.STRIPE_PUBLISHABLE_KEY ?? "",
      amount: (total / 100).toFixed(2),
      title: listing.title,
    },
  });
});

// POST /api/listings/:id/pay/confirm — verify Stripe payment and mark as paid (auth required)
listingsRouter.post("/:id/pay/confirm", requireAuth, async (c) => {
  const user = c.get("user")!;
  const { id } = c.req.param();

  const listing = await prisma.listing.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      winnerId: true,
      stripePaymentIntentId: true,
      bids: { orderBy: { amount: "desc" as const }, take: 1, select: { bidderId: true } },
    },
  });

  if (!listing) return c.json({ error: { message: "Not found", code: "NOT_FOUND" } }, 404);
  if (listing.status !== "ended") return c.json({ error: { message: "Listing is not in ended state", code: "INVALID_STATUS" } }, 400);

  const winnerId = listing.winnerId ?? listing.bids[0]?.bidderId;
  if (winnerId !== user.id) return c.json({ error: { message: "Only the winner can confirm payment", code: "FORBIDDEN" } }, 403);

  if (!listing.stripePaymentIntentId) {
    return c.json({ error: { message: "No payment initiated", code: "NO_PAYMENT" } }, 400);
  }

  // Verify with Stripe — manual capture means status is "requires_capture" (authorized, not yet charged)
  const paymentIntent = await stripe.paymentIntents.retrieve(listing.stripePaymentIntentId);
  if (paymentIntent.status !== "requires_capture" && paymentIntent.status !== "succeeded") {
    return c.json({ error: { message: "Payment authorization not completed", code: "PAYMENT_INCOMPLETE" } }, 400);
  }

  const updated = await prisma.listing.update({
    where: { id },
    data: { status: "paid", buyerConfirmed: false, sellerConfirmed: false },
    include: {
      seller: { select: { id: true, name: true, rating: true, completedDeals: true } },
      bids: { orderBy: { amount: "desc" as const }, take: 5, include: { bidder: { select: { id: true, name: true, rating: true } } } },
    },
  });

  return c.json({ data: { listing: updated } });
});

// POST /api/listings/:id/confirm — buyer or seller confirms pickup
listingsRouter.post("/:id/confirm", requireAuth, async (c) => {
  const user = c.get("user")!;
  const { id } = c.req.param();

  const listing = await prisma.listing.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      sellerId: true,
      winnerId: true,
      buyerConfirmed: true,
      sellerConfirmed: true,
      currentBid: true,
      stripePaymentIntentId: true,
      bids: { orderBy: { amount: "desc" as const }, take: 1, select: { bidderId: true } },
    },
  });

  if (!listing) return c.json({ error: { message: "Not found", code: "NOT_FOUND" } }, 404);
  if (listing.status !== "paid") return c.json({ error: { message: "Not in paid state", code: "INVALID_STATUS" } }, 400);

  const winnerId = listing.winnerId ?? listing.bids[0]?.bidderId;
  const isBuyer = user.id === winnerId;
  const isSeller = user.id === listing.sellerId;
  if (!isBuyer && !isSeller) return c.json({ error: { message: "Not authorized", code: "FORBIDDEN" } }, 403);

  const newBuyer = isBuyer ? true : listing.buyerConfirmed;
  const newSeller = isSeller ? true : listing.sellerConfirmed;
  const bothConfirmed = newBuyer && newSeller;

  const updated = await prisma.listing.update({
    where: { id },
    data: {
      buyerConfirmed: newBuyer,
      sellerConfirmed: newSeller,
      ...(bothConfirmed ? { status: "completed" } : {}),
    },
    include: {
      seller: { select: { id: true, name: true, rating: true, completedDeals: true } },
      bids: { orderBy: { amount: "desc" as const }, take: 5, include: { bidder: { select: { id: true, name: true, rating: true } } } },
    },
  });

  // Capture the escrowed payment and release payout when both confirm
  if (bothConfirmed) {
    // Capture the Stripe authorization — this is when the buyer's card is actually charged
    if (listing.stripePaymentIntentId) {
      try {
        const pi = await stripe.paymentIntents.retrieve(listing.stripePaymentIntentId);
        if (pi.status === "requires_capture") {
          await stripe.paymentIntents.capture(listing.stripePaymentIntentId);
        }
      } catch (err) {
        console.error("[escrow] failed to capture payment:", err);
      }
    }

    const payout = Math.round((listing.currentBid ?? 0) * 0.9 * 100) / 100;
    await Promise.all([
      prisma.user.update({ where: { id: listing.sellerId }, data: { balance: { increment: payout }, completedDeals: { increment: 1 } } }),
      winnerId ? prisma.user.update({ where: { id: winnerId }, data: { completedDeals: { increment: 1 } } }) : Promise.resolve(),
    ]);

    // Notify both parties when deal is complete
    const [seller, winner] = await Promise.all([
      prisma.user.findUnique({ where: { id: listing.sellerId }, select: { pushToken: true } }),
      winnerId ? prisma.user.findUnique({ where: { id: winnerId }, select: { pushToken: true } }) : null,
    ]);
    const notifications: Array<{ token: string; title: string; body: string; data: Record<string, string> }> = [];
    if (seller?.pushToken) notifications.push({
      token: seller.pushToken,
      title: "Deal complete!",
      body: `Your item "${updated.title}" sold. $${payout} added to your balance.`,
      data: { listingId: listing.id, type: "deal_completed" },
    });
    if (winner?.pushToken) notifications.push({
      token: winner.pushToken,
      title: "Deal complete!",
      body: `Pickup confirmed for "${updated.title}". Enjoy your item!`,
      data: { listingId: listing.id, type: "deal_completed" },
    });
    if (notifications.length > 0) await sendPushNotifications(notifications);
  }

  return c.json({ data: { listing: updated } });
});

// POST /api/listings/:id/no-show — seller marks buyer as no-show, starts 24h dispute window (auth required)
listingsRouter.post("/:id/no-show", requireAuth, async (c) => {
  const user = c.get("user")!;
  const { id } = c.req.param();

  const listing = await prisma.listing.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      sellerId: true,
      winnerId: true,
      currentBid: true,
      stripePaymentIntentId: true,
      bids: { orderBy: { amount: "desc" as const }, take: 1, select: { bidderId: true } },
    },
  });

  if (!listing) return c.json({ error: { message: "Not found", code: "NOT_FOUND" } }, 404);
  if (user.id !== listing.sellerId) return c.json({ error: { message: "Only the seller can report a no-show", code: "FORBIDDEN" } }, 403);
  if (listing.status !== "paid") return c.json({ error: { message: "Listing must be in paid state", code: "INVALID_STATUS" } }, 400);

  // Start the 24-hour dispute window — do NOT touch Stripe yet
  await prisma.listing.update({
    where: { id },
    data: {
      status: "no_show_pending",
      noShowReportedAt: new Date(),
    },
  });

  // Notify buyer so they can dispute within 24 hours
  const buyerId = listing.winnerId ?? listing.bids[0]?.bidderId;
  if (buyerId) {
    const buyer = await prisma.user.findUnique({
      where: { id: buyerId },
      select: { pushToken: true },
    });
    if (buyer?.pushToken) {
      await sendPushNotifications([{
        token: buyer.pushToken,
        title: "No-show reported",
        body: "Your seller reported you missed pickup. You have 24 hours to dispute this in the app.",
        data: { listingId: listing.id, type: "no_show_pending" },
      }]);
    }
  }

  return c.json({ data: { message: "No-show reported. 24-hour dispute window started." } });
});

// POST /api/listings/:id/dispute-no-show — buyer disputes a no-show claim (auth required)
listingsRouter.post("/:id/dispute-no-show", requireAuth, async (c) => {
  const user = c.get("user")!;
  const { id } = c.req.param();

  const listing = await prisma.listing.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      sellerId: true,
      winnerId: true,
      seller: { select: { pushToken: true } },
      bids: { orderBy: { amount: "desc" as const }, take: 1, select: { bidderId: true } },
    },
  });

  if (!listing) return c.json({ error: { message: "Not found", code: "NOT_FOUND" } }, 404);
  if (listing.status !== "no_show_pending") return c.json({ error: { message: "No active no-show report on this listing", code: "INVALID_STATUS" } }, 400);

  const winnerId = listing.winnerId ?? listing.bids[0]?.bidderId;
  if (user.id !== winnerId) return c.json({ error: { message: "Only the buyer can dispute a no-show", code: "FORBIDDEN" } }, 403);

  // Create dispute record
  await prisma.dispute.create({
    data: {
      listingId: listing.id,
      buyerId: user.id,
      sellerId: listing.sellerId,
      reason: "no_show",
      description: "Buyer disputes no-show claim — buyer was present at pickup location.",
      status: "open",
    },
  });

  // Restore listing to paid state — escrow stays intact, pickup can still be confirmed
  await prisma.listing.update({
    where: { id },
    data: { status: "paid", noShowReportedAt: null },
  });

  // Notify seller that dispute was filed
  if (listing.seller.pushToken) {
    await sendPushNotifications([{
      token: listing.seller.pushToken,
      title: "No-show disputed",
      body: "The buyer disputed your no-show report. An admin will review the case.",
      data: { listingId: listing.id, type: "no_show_disputed" },
    }]);
  }

  return c.json({ data: { message: "Dispute filed. Admin will review." } });
});

export { listingsRouter };

