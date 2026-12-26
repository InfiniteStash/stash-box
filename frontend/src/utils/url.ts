export const compileSiteRegex = (pattern?: string | null) => {
  if (!pattern) return;
  try {
    return new RegExp(pattern);
  } catch {
    // An invalid stored pattern must not prevent other sites from matching.
    return;
  }
};

// An empty first alternative reveals every capture slot without running the pattern.
export const hasCaptureGroups = (regex: RegExp) =>
  (new RegExp(`|${regex.source}`).exec("")?.length ?? 0) > 1;

const isWebURL = (url: string) =>
  /^https?:\/\/[^/\s]/i.test(url) && URL.canParse(url);

interface URLPreview {
  output?: string;
  secondOutput?: string;
  error?: string;
}

export const previewURL = (regex: RegExp, url: string): URLPreview => {
  if (!isWebURL(url)) return { error: "Enter an HTTP or HTTPS URL." };
  const match = regex.exec(url);
  if (!match)
    return { error: "The regular expression does not match this URL." };
  if (match.length === 1) return {}; // Site detection only.

  const output = match.slice(1).join("");
  if (output === url) return { output };
  if (!isWebURL(output)) {
    return {
      output,
      error: "The captured text must form a complete HTTP or HTTPS URL.",
    };
  }

  // Pasting a link and adding it can each run the cleaner.
  const secondOutput = regex.exec(output)?.slice(1).join("");
  if (secondOutput === undefined) {
    return {
      output,
      error: "The cleaned URL no longer matches the regular expression.",
    };
  }
  if (secondOutput !== output) {
    return {
      output,
      secondOutput,
      error:
        "Cleaning this URL twice changes it again. Check for nested capture groups.",
    };
  }
  return { output };
};

export const cleanURL = (pattern: string | undefined | null, url: string) => {
  const regex = compileSiteRegex(pattern);
  if (!regex) return;

  const result = previewURL(regex, url);
  // Callers keep the original URL when there is no safe replacement.
  if (!result.error) return result.output;
};
