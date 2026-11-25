import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthHeading } from "../AuthHeading";
import { Divider, GoogleButton } from "../GoogleButton";
import { LoginForm } from "../forms";
import { getSessionUser } from "@/server/auth/session";
import { safeNext } from "@/lib/redirect";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  oauth: "Google sign-in didn't complete. Please try again.",
  link: "That link is invalid or has expired. Please try again.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNext(typeof params.next === "string" ? params.next : null, "/home");
  if (await getSessionUser()) redirect(next);
  const error = typeof params.error === "string" ? ERRORS[params.error] : undefined;

  return (
    <>
      <AuthHeading eyebrow="Welcome back" title="Sign in to CineMatch" />
      {error && (
        <p
          role="alert"
          className="mb-4 rounded-md border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger"
        >
          {error}
        </p>
      )}
      <GoogleButton next={next} />
      <Divider />
      <LoginForm next={next} />
      <p className="mt-8 text-center text-sm text-muted">
        New here?{" "}
        <Link href="/signup" className="text-accent hover:text-accent-strong">
          Create an account
        </Link>
      </p>
    </>
  );
}
