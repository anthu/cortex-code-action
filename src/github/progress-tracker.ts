import { upsertComment, updateComment } from "./post-comment.js";

export class ProgressTracker {
  private commentId: number | null = null;
  private steps: string[] = [];
  private readonly prNumber: number;
  private readonly enabled: boolean;

  constructor(prNumber: number, enabled: boolean) {
    this.prNumber = prNumber;
    this.enabled = enabled;
  }

  async start(): Promise<void> {
    if (!this.enabled) return;
    const body = this.buildBody("Cortex Code is reviewing this pull request...", false);
    this.commentId = await upsertComment(this.prNumber, body);
  }

  addStep(text: string): void {
    this.steps.push(`- [ ] ${text}`);
  }

  async markStep(text: string): Promise<void> {
    if (!this.enabled || this.commentId === null) return;
    const idx = this.steps.findIndex((s) => s.includes(text));
    if (idx >= 0) {
      this.steps[idx] = `- [x] ${text}`;
    }
    await updateComment(this.commentId, this.buildBody("Reviewing...", false));
  }

  async complete(reviewBody: string): Promise<void> {
    if (!this.enabled) return;
    if (this.commentId !== null) {
      await updateComment(this.commentId, reviewBody);
    }
  }

  private buildBody(status: string, done: boolean): string {
    const header = done
      ? "**Cortex Code Review Complete**"
      : `**${status}**`;
    const stepList = this.steps.length > 0 ? `\n\n${this.steps.join("\n")}` : "";
    return `${header}${stepList}`;
  }
}
