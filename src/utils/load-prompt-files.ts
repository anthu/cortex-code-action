import { readFileSync, existsSync } from "fs";
import { resolve } from "path";

export function loadPromptFiles(promptFileInput: string): string {
  const workspace = process.env["GITHUB_WORKSPACE"] ?? process.cwd();

  const paths = promptFileInput
    .split("\n")
    .map((line) => line.trim())
    .filter((line) => line.length > 0);

  if (paths.length === 0) return "";

  const parts: string[] = [];
  for (const p of paths) {
    const fullPath = resolve(workspace, p);
    if (!existsSync(fullPath)) {
      process.stderr.write(`[cortex-code-action] Warning: prompt_file not found: ${p}\n`);
      continue;
    }
    const content = readFileSync(fullPath, "utf8").trim();
    if (content) parts.push(content);
  }

  return parts.join("\n\n");
}

export function buildCombinedPrompt(
  promptFileInput: string,
  inlinePrompt: string
): string {
  const fileContent = loadPromptFiles(promptFileInput);
  const parts = [fileContent, inlinePrompt].filter((p) => p.trim().length > 0);
  return parts.join("\n\n");
}
