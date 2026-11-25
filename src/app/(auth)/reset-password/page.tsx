import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthHeading } from "../AuthHeading";
import { ResetPasswordForm } from "../forms";
import { getSessionUser } from "@/server/auth/session";

export const metadata: Metadata = { title: "Choose a new password" };

/** Reached from the reset email: the link signs the user in, then they set a password. */
export default async function ResetPasswordPage() {
  if (!(await getSessionUser())) redirect("/login?error=link");
  return (
    <>
      <AuthHeading eyebrow="Reset password" title="Choose a new password" />
      <ResetPasswordForm />
    </>
  );
}
