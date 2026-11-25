import type { ReactNode } from "react";

/** Auth pages: a narrow centred column on the stage, nothing competing for attention. */
export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-sm animate-fade-up flex-col px-4 py-16 sm:py-24">
      {children}
    </div>
  );
}
