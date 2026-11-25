import Image from "next/image";
import { profileUrl } from "@/lib/images";

export function PersonChip({
  person,
  role,
}: {
  person: { tmdbId: number; name: string; profilePath: string | null };
  role?: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <span className="relative size-14 shrink-0 overflow-hidden rounded-full bg-surface-2 ring-1 ring-line">
        {person.profilePath && (
          <Image
            src={profileUrl(person.profilePath)!}
            alt=""
            fill
            sizes="56px"
            className="object-cover"
          />
        )}
      </span>
      <span className="min-w-0">
        <span className="block truncate font-display text-lg leading-tight">{person.name}</span>
        {role && <span className="text-xs text-subtle">{role}</span>}
      </span>
    </div>
  );
}
