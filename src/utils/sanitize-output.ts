const ANSI_RE = /\x1b\[[0-9;]*[mGKHF]/g;
const SECRET_PATTERNS: RegExp[] = [
  /-----BEGIN [A-Z ]+KEY-----[\s\S]+?-----END [A-Z ]+KEY-----/g,
  /ghp_[A-Za-z0-9]{36}/g,
  /gho_[A-Za-z0-9]{36}/g,
  /sk-[A-Za-z0-9-]{20,}/g,
  /[A-Za-z0-9+/]{40}={0,2}/g,
];

const MAX_COMMENT_LENGTH = 65000;
const TRUNCATION_NOTICE =
  "\n\n---\n*Review truncated. See GitHub Actions logs for full output.*";

export function sanitizeOutput(raw: string): string {
  let output = raw.replace(ANSI_RE, "");

  for (const pattern of SECRET_PATTERNS) {
    output = output.replace(pattern, "[REDACTED]");
  }

  if (output.length > MAX_COMMENT_LENGTH) {
    output =
      output.slice(0, MAX_COMMENT_LENGTH - TRUNCATION_NOTICE.length) +
      TRUNCATION_NOTICE;
  }

  return output.trim();
}
