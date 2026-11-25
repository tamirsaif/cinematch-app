import { describe, expect, it } from "vitest";
import imageLoader from "@/lib/image-loader";

const poster = "https://image.tmdb.org/t/p/w342/abc.jpg";
const backdrop = "https://image.tmdb.org/t/p/original/bd.jpg";

describe("image loader", () => {
  it("requests the smallest TMDB poster size that covers the width", () => {
    expect(imageLoader({ src: poster, width: 96 })).toBe("https://image.tmdb.org/t/p/w154/abc.jpg");
    expect(imageLoader({ src: poster, width: 384 })).toBe(
      "https://image.tmdb.org/t/p/w500/abc.jpg",
    );
    expect(imageLoader({ src: poster, width: 1920 })).toBe(
      "https://image.tmdb.org/t/p/original/abc.jpg",
    );
  });
  it("uses backdrop sizes for backdrops", () => {
    expect(imageLoader({ src: backdrop, width: 750 })).toBe(
      "https://image.tmdb.org/t/p/w780/bd.jpg",
    );
    expect(imageLoader({ src: backdrop, width: 3840 })).toBe(
      "https://image.tmdb.org/t/p/original/bd.jpg",
    );
  });
  it("passes other images through", () => {
    expect(imageLoader({ src: "https://x.supabase.co/a.png", width: 64 })).toBe(
      "https://x.supabase.co/a.png?w=64",
    );
  });
});
