import { execSync } from "child_process";

function run(cmd: string): void {
  execSync(cmd, { stdio: "inherit" });
}

export function hasUncommittedChanges(): boolean {
  try {
    const output = execSync("git diff --name-only HEAD", { encoding: "utf8" }).trim();
    return output.length > 0;
  } catch {
    return false;
  }
}

export function commitFixes(message: string): void {
  run('git config user.email "cortex-code-action[bot]@users.noreply.github.com"');
  run('git config user.name "cortex-code-action[bot]"');
  run("git add -A");
  run(`git commit -m "${message}"`);
}

export function pushChanges(): void {
  const branch = process.env["GITHUB_HEAD_REF"] ?? "";
  if (!branch) throw new Error("GITHUB_HEAD_REF not set -- cannot push");
  run(`git push origin HEAD:${branch}`);
}
