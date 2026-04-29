export const BLOCKED_TOOLS: readonly string[] = [
  "SQL",
  "snowflake_sql_execute",
  "Bash(snow sql:*)",
  "Bash(snow query:*)",
  "Bash(snowsql:*)",
  "Bash(psql:*)",
  "Bash(mysql:*)",
  "Bash(sqlite3:*)",
];

export function isBlockedTool(toolName: string): boolean {
  if (BLOCKED_TOOLS.includes(toolName)) return true;
  if (toolName.toLowerCase().includes("sql")) return true;
  return false;
}
