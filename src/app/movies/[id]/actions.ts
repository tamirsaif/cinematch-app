"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { withViewer } from "@/server/actions";
import * as diary from "@/server/services/diary";
import { fail, invalid, type ActionResult } from "@/lib/action-result";
import { ratingSchema, reviewBodySchema, tmdbIdSchema } from "@/lib/validation";

function refresh(movieId: number, username: string) {
  revalidatePath(`/movies/${movieId}`);
  revalidatePath(`/u/${username}`, "layout");
}

export async function setWatchedAction(
  movieId: number,
  watched: boolean,
): Promise<ActionResult<undefined>> {
  const id = tmdbIdSchema.safeParse(movieId);
  if (!id.success || typeof watched !== "boolean") return fail("Invalid request.");
  return withViewer(async (v) => {
    if (watched) await diary.markWatched(v.id, id.data);
    else await diary.unmarkWatched(v.id, id.data);
    refresh(id.data, v.username);
    return undefined;
  });
}

export async function setRatingAction(
  movieId: number,
  rating: number | null,
): Promise<ActionResult<undefined>> {
  const parsed = z
    .object({ movieId: tmdbIdSchema, rating: ratingSchema })
    .safeParse({ movieId, rating });
  if (!parsed.success) return invalid(parsed.error);
  return withViewer(async (v) => {
    await diary.setRating(v.id, parsed.data.movieId, parsed.data.rating);
    refresh(parsed.data.movieId, v.username);
    return undefined;
  });
}

export async function setWatchlistAction(
  movieId: number,
  add: boolean,
): Promise<ActionResult<undefined>> {
  const id = tmdbIdSchema.safeParse(movieId);
  if (!id.success || typeof add !== "boolean") return fail("Invalid request.");
  return withViewer(async (v) => {
    if (add) await diary.addToWatchlist(v.id, id.data);
    else await diary.removeFromWatchlist(v.id, id.data);
    refresh(id.data, v.username);
    return undefined;
  });
}

export async function saveReviewAction(
  movieId: number,
  body: string,
): Promise<ActionResult<undefined>> {
  const parsed = z
    .object({ movieId: tmdbIdSchema, body: reviewBodySchema })
    .safeParse({ movieId, body });
  if (!parsed.success) return invalid(parsed.error);
  return withViewer(async (v) => {
    await diary.saveReview(v.id, parsed.data.movieId, parsed.data.body);
    refresh(parsed.data.movieId, v.username);
    return undefined;
  });
}

export async function deleteReviewAction(movieId: number): Promise<ActionResult<undefined>> {
  const id = tmdbIdSchema.safeParse(movieId);
  if (!id.success) return fail("Invalid request.");
  return withViewer(async (v) => {
    await diary.deleteReview(v.id, id.data);
    refresh(id.data, v.username);
    return undefined;
  });
}
