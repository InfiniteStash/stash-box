import { describe, expect, it } from "vitest";
import { cleanURL, compileSiteRegex, previewURL } from "../url";

describe("site URL cleaning", () => {
  it.each([
    "studio",
    "performers",
  ])("keeps the original %s URL when a nested capture duplicates text", (section) => {
    const url = `https://www.clips4sale.com/${section}/123`;
    const regex =
      /(.*https?:\/\/(?:www\.)?clips4sale\.com\/(studio|performers)\/.+)/;
    expect(cleanURL(regex.source, url)).toBeUndefined();
    const fixed = regex.source.replace("(studio", "(?:studio");
    expect(cleanURL(fixed, url)).toBe(url);
  });

  it("rejects a path category as the only output", () => {
    const url = "https://pichunter.com/models/example";
    const regex =
      /^https?:\/\/(?:www\.)?pichunter\.com\/(gallery|models|sites)\/.+/;
    expect(previewURL(regex, url)).toEqual({
      output: "models",
      error: expect.stringMatching(/complete HTTP/),
    });
    expect(cleanURL(regex.source, url)).toBeUndefined();
  });

  it("keeps separate captures and skips unmatched alternatives", () => {
    const regex = /^(https:\/\/example\.org\/)(?:(cover\d+)|[^_]*(_\d+))/;
    for (const [input, output] of [
      ["cover123?ref=abc", "cover123"],
      ["name_123", "_123"],
    ]) {
      const url = cleanURL(regex.source, `https://example.org/${input}`);
      expect(url).toBe(`https://example.org/${output}`);
      expect(cleanURL(regex.source, url ?? "")).toBe(url);
    }
  });

  it("rejects a cleaned URL that no longer matches", () => {
    const regex = /^(https:\/\/example\.org\/page)\?.+/;
    expect(previewURL(regex, "https://example.org/page?test").error).toMatch(
      /no longer matches/,
    );
  });

  it("supports detection without captures, including lookahead", () => {
    const url = "https://example.org/page";
    const regex = /^https:\/\/(?:www\.)?example\.org\/(?!private)/;
    expect(previewURL(regex, url).error).toBeUndefined();
    expect(cleanURL(regex.source, url)).toBeUndefined();
  });

  it.each([
    undefined,
    null,
    "",
    "(",
    "[",
  ])("ignores missing or invalid patterns (%s)", (pattern) => {
    expect(compileSiteRegex(pattern)).toBeUndefined();
    expect(cleanURL(pattern, "https://example.org/page")).toBeUndefined();
  });
});
