import { Hono } from "hono";
import { prisma } from "../prisma";
import { auth } from "../auth";
import { zValidator } from "@hono/zod-validator";
import { z } from "zod";

type Variables = {
  user: typeof auth.$Infer.Session.user | null;
  session: typeof auth.$Infer.Session.session | null;
};

const adminRouter = new Hono<{ Variables: Variables }>();

// Admin middleware - checks for admin role
adminRouter.use("*", async (c, next) => {
  const user = c.get("user");
  if (!user) return c.json({ error: { message: "Unauthorized", code: "UNAUTHORIZED" } }, 401);
  // Check admin role in DB (since Better Auth user object may not have custom fields)
  const dbUser = await prisma.user.findUnique({ where: { id: user.id }, select: { role: true } });
  if (!dbUser || dbUser.role !== "admin") {
    return c.json({ error: { message: "Forbidden", code: "FORBIDDEN" } }, 403);
  }
  await next();
});

// KPI Dashboard
adminRouter.get("/kpis", async (c) => {
  const period = c.req.query("period") ?? "all";

  let startDate: Date | undefined;
  const now = new Date();
  if (period === "day") {
    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  } else if (period === "week") {
    const day = now.getDay();
    startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - day);
  } else if (period === "month") {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (period === "year") {
    startDate = new Date(now.getFullYear(), 0, 1);
  }

  const dateFilter = startDate ? { createdAt: { gte: startDate } } : {};

  const [
    totalUsers,
    activeUsers,
    totalListings,
    activeListings,
    totalDisputes,
    openDisputes,
    activeCoupons,
    totalBids,
    totalSales,
    recentUsers,
  ] = await Promise.all([
    prisma.user.count({ where: { role: "user", ...dateFilter } }),
    prisma.user.count({ where: { role: "user", status: "active", ...dateFilter } }),
    prisma.listing.count({ where: { ...dateFilter } }),
    prisma.listing.count({ where: { status: "live", ...dateFilter } }),
    prisma.dispute.count({ where: { ...dateFilter } }),
    prisma.dispute.count({ where: { status: { in: ["open", "investigating"] }, ...dateFilter } }),
    prisma.couponCode.count({ where: { isActive: true } }),
    prisma.bid.count({ where: { placedAt: startDate ? { gte: startDate } : undefined } }),
    prisma.listing.count({ where: { status: "sold", ...dateFilter } }),
    prisma.user.findMany({
      where: { role: "user" },
      orderBy: { createdAt: "desc" },
      take: 5,
      select: { id: true, name: true, email: true, createdAt: true, status: true },
    }),
  ]);

  // Calculate estimated revenue (10% platform fee on bids in period)
  const bids = await prisma.bid.aggregate({
    _sum: { amount: true },
    where: startDate ? { placedAt: { gte: startDate } } : {},
  });
  const totalRevenue = (bids._sum.amount ?? 0) * 0.1;

  return c.json({
    data: {
      totalUsers,
      activeUsers,
      totalListings,
      activeListings,
      totalDisputes,
      openDisputes,
      activeCoupons,
      totalBids,
      totalSales,
      totalRevenue,
      recentUsers,
    },
  });
});

// Users management
adminRouter.get("/users", async (c) => {
  const page = parseInt(c.req.query("page") ?? "1");
  const limit = parseInt(c.req.query("limit") ?? "20");
  const search = c.req.query("search") ?? "";
  const status = c.req.query("status") ?? "";

  const where: Record<string, unknown> = { role: "user" };
  if (search) {
    where.OR = [
      { name: { contains: search } },
      { email: { contains: search } },
    ];
  }
  if (status) where.status = status;

  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        name: true,
        email: true,
        phone: true,
        status: true,
        rating: true,
        completedDeals: true,
        balance: true,
        createdAt: true,
        _count: { select: { listings: true, bids: true, disputesAsBuyer: true, disputesAsSeller: true } },
      },
    }),
    prisma.user.count({ where }),
  ]);

  return c.json({ data: { users, total, page, limit } });
});

adminRouter.put(
  "/users/:id/status",
  zValidator("json", z.object({ status: z.enum(["active", "suspended", "banned"]) })),
  async (c) => {
    const { id } = c.req.param();
    const { status } = c.req.valid("json");
    const user = await prisma.user.update({
      where: { id },
      data: { status },
      select: { id: true, name: true, email: true, status: true },
    });
    return c.json({ data: { user } });
  }
);

// Coupons management
adminRouter.get("/coupons", async (c) => {
  const coupons = await prisma.couponCode.findMany({
    orderBy: { createdAt: "desc" },
  });
  return c.json({ data: { coupons } });
});

adminRouter.post(
  "/coupons",
  zValidator(
    "json",
    z.object({
      code: z.string().min(3).max(20).toUpperCase(),
      description: z.string().optional(),
      discountType: z.enum(["percentage", "free_sales", "fixed_amount"]),
      discountValue: z.number().positive(),
      usageLimit: z.number().int().positive().optional().nullable(),
      isActive: z.boolean().default(true),
      expiresAt: z.string().datetime().optional().nullable(),
    })
  ),
  async (c) => {
    const body = c.req.valid("json");
    const coupon = await prisma.couponCode.create({
      data: {
        code: body.code.toUpperCase(),
        description: body.description,
        discountType: body.discountType,
        discountValue: body.discountValue,
        usageLimit: body.usageLimit,
        isActive: body.isActive,
        expiresAt: body.expiresAt ? new Date(body.expiresAt) : null,
      },
    });
    return c.json({ data: { coupon } }, 201);
  }
);

adminRouter.put(
  "/coupons/:id",
  zValidator(
    "json",
    z.object({
      description: z.string().optional(),
      discountType: z.enum(["percentage", "free_sales", "fixed_amount"]).optional(),
      discountValue: z.number().positive().optional(),
      usageLimit: z.number().int().positive().optional().nullable(),
      isActive: z.boolean().optional(),
      expiresAt: z.string().datetime().optional().nullable(),
    })
  ),
  async (c) => {
    const { id } = c.req.param();
    const body = c.req.valid("json");
    const coupon = await prisma.couponCode.update({
      where: { id },
      data: {
        ...body,
        expiresAt: body.expiresAt !== undefined ? (body.expiresAt ? new Date(body.expiresAt) : null) : undefined,
      },
    });
    return c.json({ data: { coupon } });
  }
);

adminRouter.delete("/coupons/:id", async (c) => {
  const { id } = c.req.param();
  await prisma.couponCode.delete({ where: { id } });
  return c.json({ data: { success: true } });
});

// Disputes management
adminRouter.get("/disputes", async (c) => {
  const page = parseInt(c.req.query("page") ?? "1");
  const limit = parseInt(c.req.query("limit") ?? "20");
  const status = c.req.query("status") ?? "";

  const where: Record<string, unknown> = {};
  if (status) where.status = status;

  const [disputes, total] = await Promise.all([
    prisma.dispute.findMany({
      where,
      skip: (page - 1) * limit,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        listing: { select: { id: true, title: true, currentBid: true } },
        buyer: { select: { id: true, name: true, email: true } },
        seller: { select: { id: true, name: true, email: true } },
      },
    }),
    prisma.dispute.count({ where }),
  ]);

  return c.json({ data: { disputes, total, page, limit } });
});

adminRouter.put(
  "/disputes/:id",
  zValidator(
    "json",
    z.object({
      status: z.enum(["open", "investigating", "resolved_buyer", "resolved_seller", "closed"]),
      resolution: z.string().optional(),
    })
  ),
  async (c) => {
    const { id } = c.req.param();
    const body = c.req.valid("json");
    const currentUser = c.get("user")!;
    const dispute = await prisma.dispute.update({
      where: { id },
      data: {
        status: body.status,
        resolution: body.resolution,
        resolvedBy: currentUser.id,
        resolvedAt: ["resolved_buyer", "resolved_seller", "closed"].includes(body.status) ? new Date() : undefined,
      },
      include: {
        listing: { select: { id: true, title: true } },
        buyer: { select: { id: true, name: true } },
        seller: { select: { id: true, name: true } },
      },
    });
    return c.json({ data: { dispute } });
  }
);

export { adminRouter };
