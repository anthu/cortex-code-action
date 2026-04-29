import { isBlockedTool } from "./blocked-tools.js";
import { isBlockedPath } from "./blocked-paths.js";

export type Permissions = "read-only" | "read-write";

type ToolInput = Record<string, unknown>;

type PermissionResult =
  | { behavior: "allow" }
  | { behavior: "deny"; message: string };

type CanUseTool = (
  toolName: string,
  input: ToolInput
) => Promise<PermissionResult>;

const WRITE_COMMANDS_RE =
  /\bgit\s+(commit|push|add|rm|reset|rebase|merge|cherry-pick)\b/;

const READ_WRITE_BLOCKED_TOOLS = ["Write", "Edit"];

function extractPaths(input: ToolInput): string[] {
  const candidates = [
    input["file_path"],
    input["path"],
    input["resource"],
    input["filename"],
    input["target"],
  ];
  return candidates
    .filter((v): v is string => typeof v === "string" && v.length > 0);
}

export function createSecurityGate(permissions: Permissions): CanUseTool {
  return async (toolName: string, input: ToolInput): Promise<PermissionResult> => {
    try {
      if (isBlockedTool(toolName)) {
        return {
          behavior: "deny",
          message: `SQL execution is permanently disabled in this action. Blocked tool: "${toolName}". See docs/security.md for details.`,
        };
      }

      const paths = extractPaths(input);
      for (const p of paths) {
        if (isBlockedPath(p)) {
          return {
            behavior: "deny",
            message: `Access to sensitive file path denied: "${p}". Reading credential and key files is permanently disabled. See docs/security.md for details.`,
          };
        }
      }

      if (permissions === "read-only") {
        if (READ_WRITE_BLOCKED_TOOLS.includes(toolName)) {
          return {
            behavior: "deny",
            message: `File modifications are not allowed in read-only mode (blocked: "${toolName}"). Set permissions: read-write to enable auto-fix commits.`,
          };
        }

        if (toolName === "Bash") {
          const command = String(input["command"] ?? "");
          if (WRITE_COMMANDS_RE.test(command)) {
            return {
              behavior: "deny",
              message: `Git write operations are not allowed in read-only mode. Command blocked: "${command}".`,
            };
          }
        }
      }

      return { behavior: "allow" };
    } catch (err) {
      return {
        behavior: "deny",
        message: `Security gate error (denying by default): ${String(err)}`,
      };
    }
  };
}
