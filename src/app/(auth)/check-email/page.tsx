import type { Metadata } from "next";
import { AuthHeading } from "../AuthHeading";

export const metadata: Metadata = { title: "Check your email" };

export default async function CheckEmailPage({ searchParams }: PageProps<"/check-email">) {
  const { email } = await searchParams;
  return (
    <AuthHeading eyebrow="One more step" title="Check your inbox">
      We sent a confirmation link{typeof email === "string" ? ` to ${email}` : ""}. Open it on this
      device to finish creating your account.
    </AuthHeading>
  );
}
