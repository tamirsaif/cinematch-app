/**
 * zod schemas for everything the client sends us. Server actions parse their input
 * with these; nothing from the browser is trusted without passing through here.
 */
import { z } from "zod";

export const USERNAME_RE = /^[a-z0-9_]{3,20}$/;

export const usernameSchema = z
  .string()
  .trim()
  .toLowerCase()
  .regex(USERNAME_RE, "3 to 20 characters: letters, numbers and underscores.");

export const emailSchema = z.email("Enter a valid email address.").trim().toLowerCase();
export const passwordSchema = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Use at most 72 characters.");

export const signUpSchema = z.object({ email: emailSchema, password: passwordSchema });
export const signInSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});
export const forgotPasswordSchema = z.object({ email: emailSchema });
export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirm: z.string() })
  .refine((v) => v.password === v.confirm, {
    message: "Passwords don't match.",
    path: ["confirm"],
  });

export const displayNameSchema = z
  .string()
  .trim()
  .min(1, "Enter a name.")
  .max(50, "At most 50 characters.");

export const onboardingSchema = z.object({
  username: usernameSchema,
  displayName: displayNameSchema,
});

export const profileSettingsSchema = z.object({
  displayName: displayNameSchema,
  bio: z.string().trim().max(300, "At most 300 characters."),
  isPrivate: z.boolean(),
  watchlistVisibility: z.enum(["PUBLIC", "FOLLOWERS", "PRIVATE"]),
});

export const tmdbIdSchema = z.coerce.number().int().positive().max(100_000_000);
export const uuidSchema = z.uuid();

/** Ratings come from the UI as 1..10 (half-star steps), or null to clear the rating. */
export const ratingSchema = z.number().int().min(1).max(10).nullable();

export const reviewBodySchema = z
  .string()
  .trim()
  .min(1, "Write something first.")
  .max(5000, "Reviews are limited to 5,000 characters.");

export const AVATAR_MAX_BYTES = 2 * 1024 * 1024;
export const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

/** Convert a checkbox FormData value to a boolean. */
export const checkbox = z.preprocess((v) => v === "on" || v === "true" || v === true, z.boolean());
