import { Hono } from "hono";
import type { Context, Next } from "hono";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";
import { prisma } from "../prisma";
import { auth } from "../auth";

type Variables = { user: typeof auth.$Infer.Session.user | null; session: typeof auth.$Infer.Session.session | null };

const ratingsRouter = new Hono<{ Variables: Variables }>();

const requireAuth = async (c: Context<{ Variables: Variables }>, next: Next) => {
  if (!c.get("user")) return c.json({ error: { message: "Unauthorized", code: "UNAUTHORIZED" } }, 401);
  await next();
};

// POST /api/ratings/:listingId — submit a rating for counterparty
ratingsRouter.post(
  "/:listingId",
  requireAuth,
  zValidator("json", z.object({
    score: z.number().int().min(1).max(5),
    comment: z.string().max(500).optional(),
  })),
  async (c) => {
    const user = c.get("user")!;
    const listingId = c.req.param("listingId");
    if (!listingId) return c.json({ error: { message: "Missing listingId", code: "INVALID" } }, 400);
    const { score, comment } = c.req.valid("json");

    const listing = await prisma.listing.findUnique({
      where: { id: listingId },
      select: {
        id: true,
        status: true,
        sellerId: true,
        winnerId: true,
        bids: { orderBy: { amount: "desc" as const }, take: 1, select: { bidderId: true } },
      },
    });

    if (!listing) return c.json({ error: { message: "Not found", code: "NOT_FOUND" } }, 404);
    if (listing.status !== "completed") return c.json({ error: { message: "Deal not completed", code: "INVALID_STATUS" } }, 400);

    const buyerId = listing.winnerId ?? listing.bids[0]?.bidderId;
    const isBuyer = user.id === buyerId;
    const isSeller = user.id === listing.sellerId;
    if (!isBuyer && !isSeller) return c.json({ error: { message: "Not a party to this deal", code: "FORBIDDEN" } }, 403);

    // Who are we rating? The counterparty.
    const toId = isBuyer ? listing.sellerId : (buyerId ?? "");
    if (!toId) return c.json({ error: { message: "Cannot determine counterparty", code: "INVALID" } }, 400);

    // Create rating (unique constraint prevents duplicates)
    let rating;
    try {
      rating = await prisma.rating.create({
        data: { listingId, fromId: user.id, toId, score, comment },
      });
    } catch (err: unknown) {
      const prismaErr = err as { code?: string };
      if (prismaErr?.code === "P2002") return c.json({ error: { message: "Already rated", code: "ALREADY_RATED" } }, 409);
      throw err;
    }

    // Recalculate recipient's average rating
    const agg = await prisma.rating.aggregate({
      where: { toId },
      _avg: { score: true },
      _count: { score: true },
    });
    await prisma.user.update({
      where: { id: toId },
      data: { rating: Math.round((agg._avg.score ?? 5) * 10) / 10 },
    });

    return c.json({ data: { rating } });
  }
);

// GET /api/ratings/user/:userId — get recent ratings for a user
ratingsRouter.get("/user/:userId", async (c) => {
  const { userId } = c.req.param();
  const limit = Math.min(20, parseInt(c.req.query("limit") ?? "10"));

  const [ratings, user] = await Promise.all([
    prisma.rating.findMany({
      where: { toId: userId },
      orderBy: { createdAt: "desc" },
      take: limit,
      include: {
        from: { select: { id: true, name: true } },
        listing: { select: { id: true, title: true } },
      },
    }),
    prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, rating: true, completedDeals: true, createdAt: true },
    }),
  ]);

  if (!user) return c.json({ error: { message: "Not found", code: "NOT_FOUND" } }, 404);
  return c.json({ data: { user, ratings } });
});

// GET /api/ratings/check/:listingId — has the current user already rated for this deal?
ratingsRouter.get("/check/:listingId", requireAuth, async (c) => {
  const user = c.get("user")!;
  const listingId = c.req.param("listingId");
  if (!listingId) return c.json({ error: { message: "Missing listingId", code: "INVALID" } }, 400);
  const existing = await prisma.rating.findUnique({
    where: { listingId_fromId: { listingId, fromId: user.id } },
  });
  return c.json({ data: { hasRated: !!existing } });
});

export { ratingsRouter };
