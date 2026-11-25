"use client";

import { useActionState, useState, useTransition } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { Button } from "@/components/ui/Button";
import { FormMessage } from "@/components/forms/FormMessage";
import { SubmitButton } from "@/components/forms/SubmitButton";
import { idle } from "@/lib/action-result";
import { AVATAR_MAX_BYTES } from "@/lib/validation";
import { removeAvatarAction, uploadAvatarAction } from "./actions";

export function AvatarForm({
  name,
  seed,
  avatarUrl,
}: {
  name: string;
  seed: string;
  avatarUrl: string | null;
}) {
  const [state, action] = useActionState(uploadAvatarAction, idle);
  const [preview, setPreview] = useState<string | null>(null);
  const [clientError, setClientError] = useState<string | null>(null);
  const [removing, startRemove] = useTransition();

  return (
    <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
      <Avatar name={name} seed={seed} src={preview ?? avatarUrl} size="xl" />
      <form action={action} className="space-y-3">
        <FormMessage state={state} />
        <input
          type="file"
          name="avatar"
          accept="image/jpeg,image/png,image/webp"
          aria-label="Profile picture"
          className="block text-sm text-muted file:mr-3 file:rounded-md file:border file:border-line-strong file:bg-surface file:px-3 file:py-1.5 file:text-ink"
          onChange={(e) => {
            const file = e.target.files?.[0];
            setClientError(null);
            if (!file) return setPreview(null);
            // Checked again on the server; this is only for fast feedback.
            if (file.size > AVATAR_MAX_BYTES) {
              setClientError("Images must be 2 MB or smaller.");
              e.target.value = "";
              return;
            }
            setPreview(URL.createObjectURL(file));
          }}
        />
        {clientError && <p className="text-sm text-danger">{clientError}</p>}
        <p className="text-xs text-subtle">
          JPEG, PNG or WebP, up to 2 MB. Without a picture we show your initials.
        </p>
        <div className="flex gap-2">
          <SubmitButton size="sm" disabled={!preview} pendingLabel="Uploading…">
            Upload
          </SubmitButton>
          {avatarUrl && (
            <Button
              variant="ghost"
              size="sm"
              disabled={removing}
              onClick={() => startRemove(async () => void (await removeAvatarAction()))}
            >
              Use initials instead
            </Button>
          )}
        </div>
      </form>
    </div>
  );
}
