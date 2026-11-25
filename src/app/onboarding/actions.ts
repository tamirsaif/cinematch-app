"use server";

import { redirect } from "next/navigation";
import { getSessionUser } from "@/server/auth/session";
import { createProfile } from "@/server/services/profiles";
import { fail, invalid, type ActionResult } from "@/lib/action-result";
import { onboardingSchema } from "@/lib/validation";

export async function completeOnboarding(
  _: ActionResult,
  formData: FormData,
): Promise<ActionResult> {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const parsed = onboardingSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return invalid(parsed.error);

  const result = await createProfile({ userId: user.id, ...parsed.data });
  if (!result.ok) {
    if (result.reason === "exists") redirect("/home");
    const message =
      result.reason === "taken" ? "That username is taken." : "That username is reserved.";
    return fail(message, { username: [message] });
  }
  redirect("/home");
}
