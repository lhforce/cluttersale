import { z } from "zod";

/**
 * Environment variable schema using Zod
 * This ensures all required environment variables are present and valid
 */
const envSchema = z.object({
  // Server Configuration
  PORT: z.string().optional().default("3000"),
  NODE_ENV: z.string().optional(),
  BACKEND_URL: z.string().optional().default("http://localhost:3000"),
  // Database
  DATABASE_URL: z.string().default("prisma+postgres://accelerate.prisma-data.net/?api_key=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJqd3RfaWQiOjEsInNlY3VyZV9rZXkiOiJza18xLTVQYkc0eHAyRkhYbnJGLU1uVDQiLCJhcGlfa2V5IjoiMDFLUE00OTBURkZQTkpHSzEyTUc0WFJCTkMiLCJ0ZW5hbnRfaWQiOiJkNGY3ZTMwMjk4ZjNhZmRjMTY5MWIxNjM5NmZjNjM2NmEzNmFkYTMzMDY3MzI0NjU3NDQ2MGM5MGY3N2I4YjI5IiwiaW50ZXJuYWxfc2VjcmV0IjoiMDVjN2YzZjItYzhiYi00MjdkLWI1ZTMtMjMxZmYxMWRkYzg2In0.riQdNq6JwVnGxxezFBQq3z_ojtxSaa63Vval8C6Qo78"),
  DIRECT_URL: z.string().optional(),
  // Better Auth
  BETTER_AUTH_SECRET: z.string().min(1, "BETTER_AUTH_SECRET is required"),
  // Admin credentials
  ADMIN_EMAIL: z.string().email().default("admin@clutter.sale"),
  ADMIN_PASSWORD: z.string().min(8).default("Admin1234!"),
  // Stripe
  STRIPE_SECRET_KEY: z.string().min(1, "STRIPE_SECRET_KEY is required"),
  STRIPE_PUBLISHABLE_KEY: z.string().min(1, "STRIPE_PUBLISHABLE_KEY is required"),
});

/**
 * Validate and parse environment variables
 */
function validateEnv() {
  try {
    const parsed = envSchema.parse(process.env);
    console.log("✅ Environment variables validated successfully");
    return parsed;
  } catch (error) {
    if (error instanceof z.ZodError) {
      console.error("❌ Environment variable validation failed:");
      error.issues.forEach((err: any) => {
        console.error(`  - ${err.path.join(".")}: ${err.message}`);
      });
      console.error("\nPlease check your .env file and ensure all required variables are set.");
      process.exit(1);
    }
    throw error;
  }
}

/**
 * Validated and typed environment variables
 */
export const env = validateEnv();

/**
 * Type of the validated environment variables
 */
export type Env = z.infer<typeof envSchema>;

/**
 * Extend process.env with our environment variables
 */
declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace NodeJS {
    // eslint-disable-next-line import/namespace
    interface ProcessEnv extends z.infer<typeof envSchema> {}
  }
}
