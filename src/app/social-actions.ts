"use server";

import { revalidatePath } from "next/cache";
import { withViewer } from "@/server/actions";
import * as follows from "@/server/services/follows";
import { fail, type ActionResult } from "@/lib/action-result";
import { uuidSchema } from "@/lib/validation";

/** Follow / unfollow / request actions shared by profile pages, search and requests. */

function check(id: unknown) {
  return uuidSchema.safeParse(id);
}

export async function followAction(
  targetId: string,
): Promise<ActionResult<"PENDING" | "ACCEPTED">> {
  const id = check(targetId);
  if (!id.success) return fail("Invalid request.");
  const res = await withViewer((v) => follows.follow(v.id, id.data));
  revalidatePath("/u/[username]", "layout");
  return res;
}

export async function unfollowAction(targetId: string): Promise<ActionResult<undefined>> {
  const id = check(targetId);
  if (!id.success) return fail("Invalid request.");
  const res = await withViewer(async (v) => follows.unfollow(v.id, id.data));
  revalidatePath("/u/[username]", "layout");
  return res as ActionResult<undefined>;
}

export async function respondAction(
  requesterId: string,
  accept: boolean,
): Promise<ActionResult<undefined>> {
  const id = check(requesterId);
  if (!id.success || typeof accept !== "boolean") return fail("Invalid request.");
  const res = await withViewer(async (v) => follows.respondToRequest(v.id, id.data, accept));
  revalidatePath("/requests");
  revalidatePath("/u/[username]", "layout");
  return res as ActionResult<undefined>;
}

export async function removeFollowerAction(followerId: string): Promise<ActionResult<undefined>> {
  const id = check(followerId);
  if (!id.success) return fail("Invalid request.");
  const res = await withViewer(async (v) => follows.removeFollower(v.id, id.data));
  revalidatePath("/u/[username]", "layout");
  return res as ActionResult<undefined>;
}
