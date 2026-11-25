"use client";

import { useActionState } from "react";
import { Field } from "@/components/forms/Field";
import { FormMessage } from "@/components/forms/FormMessage";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { idle } from "@/lib/action-result";
import { completeOnboarding } from "./actions";

export function OnboardingForm({
  suggestedUsername,
  suggestedName,
}: {
  suggestedUsername: string;
  suggestedName: string;
}) {
  const [state, action] = useActionState(completeOnboarding, idle);
  const errs = state.ok ? undefined : state.fieldErrors;
  return (
    <form action={action} className="space-y-4">
      <FormMessage state={state} />
      <Field
        label="Username"
        name="username"
        defaultValue={suggestedUsername}
        autoComplete="username"
        hint="Your profile lives at cinematch/u/username. Letters, numbers, underscores."
        required
        pattern="[A-Za-z0-9_]{3,20}"
        errors={errs?.username}
      />
      <Field
        label="Display name"
        name="displayName"
        defaultValue={suggestedName}
        autoComplete="name"
        required
        maxLength={50}
        errors={errs?.displayName}
      />
      <SubmitButton size="lg" className="w-full" pendingLabel="Setting up…">
        Continue
      </SubmitButton>
    </form>
  );
}
