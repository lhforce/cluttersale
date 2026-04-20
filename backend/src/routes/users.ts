import { Hono } from "hono";
import type { Context, Next } from "hono";
import { prisma } from "../prisma";
import { auth } from "../auth";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";

type Variables = {
  user: typeof auth.$Infer.Session.user | null;
  session: typeof auth.$Infer.Session.session | null;
};

const usersRouter = new Hono<{ Variables: Variables }>();

const requireAuth = async (c: Context<{ Variables: Variables }>, next: Next) => {
  const user = c.get("user");
  if (!user) return c.json({ error: { message: "Unauthorized", code: "UNAUTHORIZED" } }, 401);
  await next();
};

const listingInclude = {
  seller: { select: { id: true, name: true, rating: true, completedDeals: true } },
  bids: {
    orderBy: { amount: "desc" as const },
    take: 10,
    include: { bidder: { select: { id: true, name: true, rating: true } } },
  },
  _count: { select: { bids: true } },
} as const;

// GET /api/users/me — current user profile
usersRouter.get("/me", requireAuth, async (c) => {
  const user = c.get("user")!;
  const dbUser = await prisma.user.findUnique({
    where: { id: user.id },
    select: { id: true, name: true, email: true, phone: true, rating: true, completedDeals: true, balance: true, zipcode: true, createdAt: true, status: true, image: true },
  });
  if (!dbUser) return c.json({ error: { message: "User not found", code: "NOT_FOUND" } }, 404);
  return c.json({ data: { user: dbUser } });
});

// PUT /api/users/me — update profile
usersRouter.put(
  "/me",
  requireAuth,
  zValidator("json", z.object({
    name: z.string().min(1).optional(),
    phone: z.string().optional(),
    zipcode: z.string().optional(),
  })),
  async (c) => {
    const user = c.get("user")!;
    const body = c.req.valid("json");
    const updated = await prisma.user.update({
      where: { id: user.id },
      data: body,
      select: { id: true, name: true, email: true, phone: true, rating: true, completedDeals: true, balance: true, zipcode: true, createdAt: true, status: true },
    });
    return c.json({ data: { user: updated } });
  }
);

// GET /api/users/me/listings — my selling listings (all statuses)
usersRouter.get("/me/listings", requireAuth, async (c) => {
  const user = c.get("user")!;
  const listings = await prisma.listing.findMany({
    where: { sellerId: user.id },
    orderBy: { createdAt: "desc" },
    include: listingInclude,
  });
  return c.json({ data: { listings } });
});

// GET /api/users/me/bids — listings I've bid on (not sold by me)
usersRouter.get("/me/bids", requireAuth, async (c) => {
  const user = c.get("user")!;

  const myBids = await prisma.bid.findMany({
    where: { bidderId: user.id },
    select: { listingId: true },
    distinct: ["listingId"],
  });
  const listingIds = myBids.map((b) => b.listingId);

  const listings = await prisma.listing.findMany({
    where: { id: { in: listingIds }, sellerId: { not: user.id } },
    orderBy: { endsAt: "asc" },
    include: listingInclude,
  });
  return c.json({ data: { listings } });
});

// POST /api/users/push-token — register Expo push token
usersRouter.post("/push-token", async (c) => {
  const user = c.get("user");
  if (!user) return c.json({ error: { message: "Unauthorized", code: "UNAUTHORIZED" } }, 401);

  const { token } = await c.req.json();
  if (!token || typeof token !== "string") {
    return c.json({ error: { message: "Invalid token", code: "INVALID_TOKEN" } }, 400);
  }

  await prisma.user.update({ where: { id: user.id }, data: { pushToken: token } });
  return c.json({ data: { success: true } });
});

export { usersRouter };
