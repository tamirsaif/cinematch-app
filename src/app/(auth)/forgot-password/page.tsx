import type { Metadata } from "next";
import Link from "next/link";
import { AuthHeading } from "../AuthHeading";
import { ForgotPasswordForm } from "../forms";

export const metadata: Metadata = { title: "Reset password" };

export default function ForgotPasswordPage() {
  return (
    <>
      <AuthHeading eyebrow="Reset password" title="Forgot your password?">
        Enter your email and we&rsquo;ll send you a link to choose a new one.
      </AuthHeading>
      <ForgotPasswordForm />
      <p className="mt-8 text-center text-sm text-muted">
        <Link href="/login" className="hover:text-ink">
          Back to sign in
        </Link>
      </p>
    </>
  );
}
