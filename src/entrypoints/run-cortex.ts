import * as core from "@actions/core";
import { query } from "cortex-code-agent-sdk";
import { createSecurityGate, type Permissions } from "../security/can-use-tool.js";
import {
  detectMode,
  getPRContextFromEvent,
} from "../modes/detect-mode.js";
import {
  buildReviewPrompt,
  buildMentionPrompt,
  getPRDiff,
  getChangedFiles,
} from "../prompt/build-prompt.js";
import {
  REVIEW_SYSTEM_PROMPT,
  MENTION_SYSTEM_PROMPT,
  FIX_SYSTEM_PROMPT,
} from "../prompt/system-prompts.js";
import { ProgressTracker } from "../github/progress-tracker.js";
import { upsertComment } from "../github/post-comment.js";
import { buildCombinedPrompt } from "../utils/load-prompt-files.js";
import { sanitizeOutput } from "../utils/sanitize-output.js";
import {
  hasUncommittedChanges,
  commitFixes,
  pushChanges,
} from "../github/commit-fixes.js";

const MAX_TURNS_CAP = 15;

function getInput(name: string, defaultValue = ""): string {
  return process.env[`INPUT_${name.toUpperCase().replace(/-/g, "_")}`] ?? defaultValue;
}

async function run(): Promise<void> {
  const triggerPhrase = getInput("trigger_phrase", "@cortex");
  const promptFileInput = getInput("prompt_file");
  const inlinePrompt = getInput("prompt");
  const customPrompt = buildCombinedPrompt(promptFileInput, inlinePrompt);
  const maxTurnsRaw = parseInt(getInput("max_turns", "5"), 10);
  const maxTurns = Math.min(isNaN(maxTurnsRaw) ? 5 : maxTurnsRaw, MAX_TURNS_CAP);
  const modeInput = getInput("mode", "auto");
  const permissions = getInput("permissions", "read-only") as Permissions;
  const trackProgress = getInput("track_progress", "true") === "true";
  const model = getInput("model", "auto");

  const detected = detectMode(modeInput, triggerPhrase, permissions);
  if (!detected) {
    core.info("No matching event/mode detected. Skipping.");
    return;
  }

  const { mode, prNumber, commentBody } = detected;
  core.info(`Mode: ${mode}, PR: #${prNumber}`);

  const prContext = getPRContextFromEvent();
  const diff = getPRDiff(prContext.baseBranch);
  const changedFiles = getChangedFiles(prContext.baseBranch);

  let prompt: string;
  let systemPrompt: string;

  if (mode === "mention") {
    prompt = buildMentionPrompt(
      { question: "", prNumber, commentBody, triggerPhrase },
      customPrompt
    );
    systemPrompt = MENTION_SYSTEM_PROMPT;
  } else if (mode === "fix") {
    prompt = buildReviewPrompt(
      { ...prContext, number: prNumber, changedFiles, diff },
      customPrompt
    );
    systemPrompt = FIX_SYSTEM_PROMPT;
  } else {
    prompt = buildReviewPrompt(
      { ...prContext, number: prNumber, changedFiles, diff },
      customPrompt
    );
    systemPrompt = REVIEW_SYSTEM_PROMPT;
  }

  const tracker = new ProgressTracker(prNumber, trackProgress);
  await tracker.start();

  if (mode === "review") {
    tracker.addStep("Read changed files");
    tracker.addStep("Analyze code quality");
    tracker.addStep("Check for security issues");
    tracker.addStep("Post review");
  }

  const securityGate = createSecurityGate(permissions);
  let outputBuffer = "";

  for await (const event of query({
    prompt,
    options: {
      systemPrompt,
      maxTurns,
      model,
      canUseTool: securityGate,
      permissionMode: "default",
    },
  })) {
    if (event.type === "assistant") {
      for (const block of event.content) {
        if (block.type === "text") {
          outputBuffer += block.text;
        }
        if (block.type === "tool_use") {
          core.debug(`Tool call: ${block.name}`);
          await tracker.markStep("Analyze code quality");
        }
      }
    }

    if (event.type === "result") {
      if (event.is_error) {
        core.warning(`Agent finished with error: ${event.errors?.join(", ")}`);
      }
    }
  }

  const sanitized = sanitizeOutput(outputBuffer);
  const finalBody = `## Cortex Code Review\n\n${sanitized}`;

  const commentId = await upsertComment(prNumber, finalBody);
  core.setOutput("comment_id", String(commentId));
  core.info(`Review posted as comment #${commentId}`);

  await tracker.complete(finalBody);

  if (mode === "fix" && permissions === "read-write" && hasUncommittedChanges()) {
    commitFixes("[cortex-code-action] Auto-fix suggested issues");
    pushChanges();
    core.info("Auto-fix committed and pushed.");
  }
}

run().catch((err: unknown) => {
  core.setFailed(`cortex-code-action failed: ${String(err)}`);
  process.exit(1);
});
