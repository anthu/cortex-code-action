import { readFileSync } from "fs";

export type Mode = "review" | "mention" | "fix";

interface GitHubEvent {
  action?: string;
  pull_request?: {
    number: number;
    title: string;
    body: string;
    base: { ref: string };
    head: { ref: string };
    user: { login: string };
  };
  issue?: { pull_request?: unknown; number: number };
  comment?: { body: string };
  review_comment?: { body: string };
}

export interface DetectedMode {
  mode: Mode;
  prNumber: number;
  triggerPhrase: string;
  commentBody: string;
}

function loadEvent(): GitHubEvent {
  const eventPath = process.env["GITHUB_EVENT_PATH"] ?? "";
  if (!eventPath) return {};
  try {
    const text = readFileSync(eventPath, "utf8");
    return JSON.parse(text) as GitHubEvent;
  } catch {
    return {};
  }
}

export function detectMode(
  modeInput: string,
  triggerPhrase: string,
  permissions: string
): DetectedMode | null {
  const eventName = process.env["GITHUB_EVENT_NAME"] ?? "";
  const event = loadEvent();

  if (modeInput === "review" || (modeInput === "auto" && eventName === "pull_request")) {
    const pr = event.pull_request;
    if (!pr) return null;
    return {
      mode: "review",
      prNumber: pr.number,
      triggerPhrase,
      commentBody: "",
    };
  }

  if (modeInput === "mention" || modeInput === "auto") {
    const commentBody =
      event.comment?.body ?? event.review_comment?.body ?? "";
    const prNumber = event.pull_request?.number ?? event.issue?.number ?? 0;
    if (commentBody.toLowerCase().includes(triggerPhrase.toLowerCase()) && prNumber > 0) {
      return {
        mode: "mention",
        prNumber,
        triggerPhrase,
        commentBody,
      };
    }
  }

  if (modeInput === "fix" && permissions === "read-write") {
    const pr = event.pull_request;
    if (!pr) return null;
    return {
      mode: "fix",
      prNumber: pr.number,
      triggerPhrase,
      commentBody: "",
    };
  }

  return null;
}

export function getPRContextFromEvent(): {
  title: string;
  body: string;
  baseBranch: string;
  headBranch: string;
  author: string;
} {
  const event = loadEvent();
  const pr = event.pull_request;
  return {
    title: pr?.title ?? "",
    body: pr?.body ?? "",
    baseBranch: pr?.base.ref ?? "main",
    headBranch: pr?.head.ref ?? "",
    author: pr?.user.login ?? "",
  };
}
