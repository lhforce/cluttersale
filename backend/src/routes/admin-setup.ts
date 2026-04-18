import { Hono } from "hono";
import { prisma } from "../prisma";
import { auth } from "../auth";
import { env } from "../env";

const adminSetupRouter = new Hono();

// Create initial admin - only works if no admin exists yet
adminSetupRouter.post("/create-admin", async (c) => {
  const existingAdmin = await prisma.user.findFirst({ where: { role: "admin" } });
  if (existingAdmin) {
    return c.json({ error: { message: "Admin already exists" } }, 400);
  }

  // Create admin via Better Auth
  const result = await auth.api.signUpEmail({
    body: {
      email: env.ADMIN_EMAIL,
      password: env.ADMIN_PASSWORD,
      name: "Admin",
    },
    headers: c.req.raw.headers,
  });

  if (!result || (result as { error?: unknown }).error) {
    // User might already exist, just update role
    const user = await prisma.user.findUnique({ where: { email: env.ADMIN_EMAIL } });
    if (user) {
      await prisma.user.update({ where: { id: user.id }, data: { role: "admin" } });
      return c.json({ data: { message: "Admin role granted to existing user" } });
    }
    return c.json({ error: { message: "Failed to create admin" } }, 500);
  }

  // Set role to admin
  await prisma.user.update({
    where: { email: env.ADMIN_EMAIL },
    data: { role: "admin" },
  });

  return c.json({ data: { message: "Admin created successfully", email: env.ADMIN_EMAIL } });
});

export { adminSetupRouter };
