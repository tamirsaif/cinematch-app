"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createSupabaseServerClient } from "@/server/supabase/server";
import { fail, invalid, ok, type ActionResult } from "@/lib/action-result";
import { publicEnv } from "@/lib/env";
import { safeNext } from "@/lib/redirect";
import {
  forgotPasswordSchema,
  resetPasswordSchema,
  signInSchema,
  signUpSchema,
} from "@/lib/validation";

/** Where auth emails and OAuth should send people back to. */
async function siteOrigin() {
  // Prefer the configured URL; fall back to the request host for preview deploys.
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  const proto = h.get("x-forwarded-proto") ?? "https";
  if (process.env.VERCEL_ENV === "preview" && host) return `${proto}://${host}`;
  return publicEnv.siteUrl;
}

export async function signUp(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = signUpSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signUp({
    ...parsed.data,
    options: { emailRedirectTo: `${await siteOrigin()}/auth/callback?next=/onboarding` },
  });
  if (error) return fail(error.message);
  // With "Confirm email" on, there's no session until the link is clicked.
  if (!data.session) redirect(`/check-email?email=${encodeURIComponent(parsed.data.email)}`);
  redirect("/onboarding");
}

export async function signIn(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = signInSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    // Don't reveal whether the email exists.
    if (error.code === "email_not_confirmed")
      return fail("Please confirm your email first. Check your inbox.");
    return fail("That email and password don't match.");
  }
  redirect(safeNext(formData.get("next") as string | null, "/home"));
}

export async function signInWithGoogle(formData: FormData) {
  const next = safeNext(formData.get("next") as string | null, "/home");
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}` },
  });
  if (error || !data.url) redirect("/login?error=oauth");
  redirect(data.url);
}

export async function requestPasswordReset(
  _: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createSupabaseServerClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${await siteOrigin()}/auth/callback?next=/reset-password`,
  });
  // Same message whether or not the account exists, so emails can't be probed.
  return ok(undefined, "If an account exists for that email, a reset link is on its way.");
}

export async function resetPassword(_: ActionResult, formData: FormData): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);
  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail("This reset link has expired. Request a new one.");
  redirect("/home");
}

export async function signOut() {
  const supabase = await createSupabaseServerClient();
  await supabase.auth.signOut();
  redirect("/");
}
