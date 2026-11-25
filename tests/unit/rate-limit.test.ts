import { describe, expect, it } from "vitest";
import { rateLimit } from "@/lib/rate-limit";
import { safeNext } from "@/lib/redirect";

describe("rate limit", () => {
  it("allows up to the limit per window, then resets", () => {
    const t = 1_000_000;
    for (let i = 0; i < 3; i++) expect(rateLimit("k", 3, 1000, t)).toBe(true);
    expect(rateLimit("k", 3, 1000, t + 10)).toBe(false);
    expect(rateLimit("k", 3, 1000, t + 1000)).toBe(true);
  });
});

describe("safeNext", () => {
  it("only allows same-site paths", () => {
    expect(safeNext("/movies/1")).toBe("/movies/1");
    expect(safeNext("https://evil.example")).toBe("/");
    expect(safeNext("//evil.example")).toBe("/");
    expect(safeNext("/\\evil.example")).toBe("/");
    expect(safeNext(null, "/home")).toBe("/home");
  });
});
