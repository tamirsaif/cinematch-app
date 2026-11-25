import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getViewerState } from "@/server/auth/session";
import { suggestUsername } from "@/server/services/profiles";
import { OnboardingForm } from "./OnboardingForm";

export const metadata: Metadata = { title: "Welcome" };

export default async function OnboardingPage() {
  const { user, viewer } = await getViewerState();
  if (!user) redirect("/login");
  if (viewer) redirect("/home");

  const emailName = user.email?.split("@")[0] ?? "";
  return (
    <div className="mx-auto w-full max-w-sm animate-fade-up px-4 py-16 sm:py-24">
      <p className="eyebrow mb-3">Welcome</p>
      <h1 className="font-display text-display-md">What should we call you?</h1>
      <p className="mt-3 mb-8 text-sm text-muted">You can change your display name later.</p>
      <OnboardingForm
        suggestedUsername={suggestUsername(emailName || "cinephile")}
        suggestedName={emailName}
      />
    </div>
  );
}
