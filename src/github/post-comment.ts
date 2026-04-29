import { Octokit } from "@octokit/rest";

let octokit: Octokit | null = null;

function getOctokit(): Octokit {
  if (!octokit) {
    const token = process.env["GITHUB_TOKEN"];
    if (!token) throw new Error("GITHUB_TOKEN env var not set");
    octokit = new Octokit({ auth: token });
  }
  return octokit;
}

function parseRepo(): { owner: string; repo: string } {
  const repository = process.env["GITHUB_REPOSITORY"] ?? "";
  const [owner = "", repo = ""] = repository.split("/");
  if (!owner || !repo) throw new Error(`Invalid GITHUB_REPOSITORY: ${repository}`);
  return { owner, repo };
}

const BOT_MARKER = "<!-- cortex-code-action -->";
const PROGRESS_MARKER = "<!-- cortex-code-action-progress -->";

export async function findExistingComment(prNumber: number): Promise<number | null> {
  const kit = getOctokit();
  const { owner, repo } = parseRepo();
  const { data: comments } = await kit.rest.issues.listComments({
    owner,
    repo,
    issue_number: prNumber,
    per_page: 100,
  });
  const existing = comments.find(
    (c) => c.body?.includes(BOT_MARKER) || c.body?.includes(PROGRESS_MARKER)
  );
  return existing?.id ?? null;
}

export async function postComment(prNumber: number, body: string): Promise<number> {
  const kit = getOctokit();
  const { owner, repo } = parseRepo();
  const markedBody = `${body}\n\n${BOT_MARKER}`;
  const { data } = await kit.rest.issues.createComment({
    owner,
    repo,
    issue_number: prNumber,
    body: markedBody,
  });
  return data.id;
}

export async function updateComment(commentId: number, body: string): Promise<void> {
  const kit = getOctokit();
  const { owner, repo } = parseRepo();
  const markedBody = `${body}\n\n${BOT_MARKER}`;
  await kit.rest.issues.updateComment({
    owner,
    repo,
    comment_id: commentId,
    body: markedBody,
  });
}

export async function upsertComment(prNumber: number, body: string): Promise<number> {
  const existing = await findExistingComment(prNumber);
  if (existing) {
    await updateComment(existing, body);
    return existing;
  }
  return postComment(prNumber, body);
}
