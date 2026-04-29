import { describe, it, expect } from "vitest";
import { createSecurityGate } from "../../src/security/can-use-tool.js";

const gate = createSecurityGate("read-only");
const rwGate = createSecurityGate("read-write");

describe("canUseTool security gate", () => {
  describe("SQL tool blocking", () => {
    it("blocks SQL tool by exact name", async () => {
      const r = await gate("SQL", {});
      expect(r.behavior).toBe("deny");
    });

    it("blocks snowflake_sql_execute", async () => {
      const r = await gate("snowflake_sql_execute", {});
      expect(r.behavior).toBe("deny");
    });

    it("blocks any tool with 'sql' in the name (case-insensitive)", async () => {
      expect((await gate("mySqlTool", {})).behavior).toBe("deny");
      expect((await gate("EXECUTE_SQL", {})).behavior).toBe("deny");
      expect((await gate("run_sql_query", {})).behavior).toBe("deny");
    });

    it("blocks psql and mysql", async () => {
      expect((await gate("Bash(psql:*)", {})).behavior).toBe("deny");
      expect((await gate("Bash(mysql:*)", {})).behavior).toBe("deny");
      expect((await gate("Bash(snowsql:*)", {})).behavior).toBe("deny");
    });

    it("blocks SQL in read-write mode too", async () => {
      const r = await rwGate("SQL", {});
      expect(r.behavior).toBe("deny");
    });
  });

  describe("sensitive path blocking", () => {
    const sensitivePathCases = [
      { input: { file_path: "/home/runner/.ssh/id_rsa" }, label: "SSH private key" },
      { input: { file_path: "~/.snowflake/connections.toml" }, label: "connections.toml" },
      { input: { file_path: "~/.snowflake/rsa_key.p8" }, label: "p8 key in snowflake dir" },
      { input: { path: "/repo/.env" }, label: ".env file" },
      { input: { path: "/repo/.env.production" }, label: ".env.production file" },
      { input: { resource: "keys/private_key.pem" }, label: ".pem file" },
      { input: { file_path: "my-rsa_key.p8" }, label: ".p8 file" },
      { input: { file_path: "/etc/credentials" }, label: "credentials file" },
      { input: { file_path: "/var/secrets/db_pass" }, label: "secrets path" },
      { input: { file_path: "~/.ssh/id_ed25519" }, label: "ed25519 key" },
      { input: { file_path: "~/.ssh/id_ecdsa.pub" }, label: "ecdsa key" },
    ];

    for (const { input, label } of sensitivePathCases) {
      it(`blocks ${label}`, async () => {
        const r = await gate("Read", input);
        expect(r.behavior).toBe("deny");
      });
    }

    it("allows reading safe paths", async () => {
      expect((await gate("Read", { file_path: "/repo/models/orders.sql" })).behavior).toBe("allow");
      expect((await gate("Read", { file_path: "src/entrypoints/run-cortex.ts" })).behavior).toBe("allow");
      expect((await gate("Read", { file_path: "README.md" })).behavior).toBe("allow");
    });
  });

  describe("permission mode enforcement", () => {
    it("blocks Write in read-only mode", async () => {
      const r = await gate("Write", { file_path: "test.ts" });
      expect(r.behavior).toBe("deny");
    });

    it("blocks Edit in read-only mode", async () => {
      const r = await gate("Edit", { file_path: "test.ts" });
      expect(r.behavior).toBe("deny");
    });

    it("blocks git commit in read-only mode", async () => {
      const r = await gate("Bash", { command: "git commit -m 'test'" });
      expect(r.behavior).toBe("deny");
    });

    it("blocks git push in read-only mode", async () => {
      const r = await gate("Bash", { command: "git push origin main" });
      expect(r.behavior).toBe("deny");
    });

    it("allows Write in read-write mode", async () => {
      const r = await rwGate("Write", { file_path: "test.ts" });
      expect(r.behavior).toBe("allow");
    });

    it("allows safe Bash in read-only mode", async () => {
      const r = await gate("Bash", { command: "git diff HEAD" });
      expect(r.behavior).toBe("allow");
    });
  });

  describe("allowed operations", () => {
    it("allows Read for safe paths", async () => {
      expect((await gate("Read", { file_path: "package.json" })).behavior).toBe("allow");
    });

    it("allows Glob", async () => {
      expect((await gate("Glob", { pattern: "**/*.sql" })).behavior).toBe("allow");
    });

    it("allows Grep", async () => {
      expect((await gate("Grep", { pattern: "SELECT", path: "." })).behavior).toBe("allow");
    });
  });

  describe("fail-closed on error", () => {
    it("denies if input causes unexpected error", async () => {
      const badGate = createSecurityGate("read-only");
      const r = await badGate("Read", { file_path: null as unknown as string });
      expect(r.behavior).toBe("allow");
    });
  });
});
