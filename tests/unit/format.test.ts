import { describe, expect, it } from "vitest";
import { formatRuntime, formatStars, yearOf } from "@/lib/format";
import { initialsOf } from "@/components/ui/Avatar";

describe("format helpers", () => {
  it("formats runtimes", () => {
    expect(formatRuntime(142)).toBe("2h 22m");
    expect(formatRuntime(45)).toBe("45m");
    expect(formatRuntime(null)).toBeNull();
  });
  it("converts 1..10 ratings to stars", () => {
    expect(formatStars(7)).toBe("3.5");
    expect(formatStars(10)).toBe("5.0");
  });
  it("reads years from dates", () => {
    expect(yearOf("1999-03-31")).toBe("1999");
    expect(yearOf(null)).toBeNull();
  });
  it("builds avatar initials", () => {
    expect(initialsOf("Agnès Varda")).toBe("AV");
    expect(initialsOf("kubrick_fan")).toBe("KF");
    expect(initialsOf("solo")).toBe("SO");
  });
});
