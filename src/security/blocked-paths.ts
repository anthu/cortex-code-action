export const BLOCKED_PATH_PATTERNS: readonly RegExp[] = [
  /\/\.ssh(\/|$)/,
  /~\/\.ssh(\/|$)/,
  /\/\.snowflake(\/|$)/,
  /~\/\.snowflake(\/|$)/,
  /(^|\/)\.env($|\.)/,
  /\.p8$/,
  /\.pem$/,
  /\/id_rsa($|_)/,
  /\/id_ed25519($|_)/,
  /\/id_ecdsa($|_)/,
  /credentials/i,
  /secrets/i,
  /rsa_key/i,
  /private[_-]?key/i,
];

export function isBlockedPath(filePath: string): boolean {
  const normalized = filePath.replace(/\\/g, "/");
  return BLOCKED_PATH_PATTERNS.some((re) => re.test(normalized));
}
