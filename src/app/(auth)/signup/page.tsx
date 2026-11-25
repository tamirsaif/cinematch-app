import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthHeading } from "../AuthHeading";
import { Divider, GoogleButton } from "../GoogleButton";
import { SignupForm } from "../forms";
import { getSessionUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Create account" };

export default async function SignupPage() {
  if (await getSessionUser()) redirect("/home");
  return (
    <>
      <AuthHeading eyebrow="Join CineMatch" title="Start your film diary">
        Rate what you watch. We&rsquo;ll learn your taste.
      </AuthHeading>
      <GoogleButton next="/onboarding" />
      <Divider />
      <SignupForm />
      <p className="mt-8 text-center text-sm text-muted">
        Already have an account?{" "}
        <Link href="/login" className="text-accent hover:text-accent-strong">
          Sign in
        </Link>
      </p>
    </>
  );
}
