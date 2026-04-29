import { execSync } from "child_process";

export interface PRContext {
  title: string;
  body: string;
  number: number;
  baseBranch: string;
  headBranch: string;
  author: string;
  changedFiles: string[];
  diff: string;
}

export interface MentionContext {
  question: string;
  prNumber: number;
  commentBody: string;
  triggerPhrase: string;
}

function runGit(command: string): string {
  try {
    return execSync(command, { encoding: "utf8" }).trim();
  } catch {
    return "";
  }
}

export function buildReviewPrompt(ctx: PRContext, customPrompt: string): string {
  const fileList = ctx.changedFiles.join("\n  - ");
  const diffSection = ctx.diff.length > 40000
    ? ctx.diff.slice(0, 40000) + "\n\n[Diff truncated -- too large. Review the most critical sections above.]"
    : ctx.diff;

  return [
    `PR #${ctx.number}: ${ctx.title}`,
    ctx.body ? `\nDescription:\n${ctx.body}` : "",
    `\nAuthor: ${ctx.author}`,
    `Base branch: ${ctx.baseBranch}`,
    `\nChanged files:\n  - ${fileList}`,
    `\nDiff:\n\`\`\`diff\n${diffSection}\n\`\`\``,
    customPrompt ? `\nAdditional instructions:\n${customPrompt}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildMentionPrompt(ctx: MentionContext, customPrompt: string): string {
  const question = ctx.commentBody
    .replace(new RegExp(ctx.triggerPhrase, "gi"), "")
    .trim();

  return [
    `PR #${ctx.prNumber} -- question from a team member:`,
    `\n"${question}"`,
    customPrompt ? `\nAdditional context:\n${customPrompt}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export function getPRDiff(baseBranch: string): string {
  return runGit(`git diff origin/${baseBranch}...HEAD`);
}

export function getChangedFiles(baseBranch: string): string[] {
  const output = runGit(`git diff --name-only origin/${baseBranch}...HEAD`);
  return output ? output.split("\n").filter(Boolean) : [];
}
