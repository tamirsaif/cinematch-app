"use client";

import { useActionState } from "react";
import { Field } from "@/components/forms/Field";
import { FormMessage } from "@/components/forms/FormMessage";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { idle } from "@/lib/action-result";
import { updateProfileAction } from "./actions";

type Initial = {
  displayName: string;
  bio: string;
  isPrivate: boolean;
  watchlistVisibility: "PUBLIC" | "FOLLOWERS" | "PRIVATE";
};

export function ProfileForm({ initial }: { initial: Initial }) {
  const [state, action] = useActionState(updateProfileAction, idle);
  const errs = state.ok ? undefined : state.fieldErrors;
  return (
    <form action={action} className="space-y-6">
      <FormMessage state={state} />
      <Field
        label="Display name"
        name="displayName"
        defaultValue={initial.displayName}
        maxLength={50}
        required
        errors={errs?.displayName}
      />
      <Field
        label="Bio"
        name="bio"
        multiline
        defaultValue={initial.bio}
        maxLength={300}
        placeholder="A sentence about your taste."
        errors={errs?.bio}
      />

      <fieldset className="space-y-3 rounded-card border border-line p-5">
        <legend className="px-1 text-sm font-medium">Privacy</legend>
        <label className="flex items-start gap-3">
          <input
            type="checkbox"
            name="isPrivate"
            defaultChecked={initial.isPrivate}
            className="mt-1 size-4 accent-[var(--color-accent)]"
          />
          <span>
            <span className="block text-sm">Private account</span>
            <span className="block text-xs text-subtle">
              Only followers you approve see your films, reviews, taste and lists. Others see your
              name, picture and follower counts. Making your account public again accepts all
              pending requests.
            </span>
          </span>
        </label>
        <div className="pt-2">
          <label htmlFor="watchlistVisibility" className="block text-sm">
            Who can see your watchlist
          </label>
          <select
            id="watchlistVisibility"
            name="watchlistVisibility"
            defaultValue={initial.watchlistVisibility}
            className="field mt-1.5 max-w-xs"
          >
            <option value="PUBLIC">Anyone who can see my profile</option>
            <option value="FOLLOWERS">Only my followers</option>
            <option value="PRIVATE">Only me</option>
          </select>
        </div>
      </fieldset>

      <SubmitButton pendingLabel="Saving…">Save changes</SubmitButton>
    </form>
  );
}
