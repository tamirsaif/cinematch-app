import "./setup-db";
import { beforeAll, describe, expect, it } from "vitest";
import { getDb } from "./setup-db";
import { makeMovie, makeUser, uid } from "./fixtures";
import * as diary from "@/server/services/diary";

const U = uid(1);

beforeAll(async () => {
  const db = getDb();
  await makeUser(db, 1);
  await makeMovie(db, 10);
  await makeMovie(db, 11);
});

describe("diary rules", () => {
  it("rating a film marks it watched and removes it from the watchlist", async () => {
    await diary.addToWatchlist(U, 10);
    expect((await diary.getViewerMovieState(U, 10)).inWatchlist).toBe(true);
    await diary.setRating(U, 10, 7);
    const s = await diary.getViewerMovieState(U, 10);
    expect(s).toMatchObject({ watched: true, rating: 7, inWatchlist: false });
  });

  it("refuses to add a watched film to the watchlist", async () => {
    await expect(diary.addToWatchlist(U, 10)).rejects.toThrow(/already watched/);
  });

  it("clearing a rating keeps the film watched", async () => {
    await diary.setRating(U, 10, null);
    expect(await diary.getViewerMovieState(U, 10)).toMatchObject({ watched: true, rating: null });
  });

  it("writing a review marks the film watched; un-watching deletes the review", async () => {
    await diary.saveReview(U, 11, "Haunting.");
    expect((await diary.getViewerMovieState(U, 11)).review?.body).toBe("Haunting.");
    await diary.saveReview(U, 11, "Haunting, on reflection.");
    expect((await diary.getViewerMovieState(U, 11)).review?.body).toBe("Haunting, on reflection.");
    await diary.unmarkWatched(U, 11);
    expect(await diary.getViewerMovieState(U, 11)).toMatchObject({ watched: false, review: null });
  });

  it("rejects out-of-range ratings before touching the database", async () => {
    await expect(diary.setRating(U, 10, 0)).rejects.toThrow();
    await expect(diary.setRating(U, 10, 11)).rejects.toThrow();
    await expect(diary.setRating(U, 10, 3.5)).rejects.toThrow();
  });

  it("fails cleanly for films TMDB doesn't know", async () => {
    await expect(diary.setRating(U, 999, 5)).rejects.toThrow(/couldn't find/);
  });
});
