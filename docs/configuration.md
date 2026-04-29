# Configuration Reference

## Action inputs

| Input | Required | Default | Description |
|-------|----------|---------|-------------|
| `snowflake_private_key` | Yes | - | PEM private key for Snowflake JWT auth. Store in GitHub Secrets. |
| `snowflake_account` | Yes | - | Account identifier, e.g. `myorg-myaccount` or `xy12345.eu-central-1` |
| `snowflake_user` | Yes | - | Snowflake username for the CI service user |
| `snowflake_role` | No | `PUBLIC` | Role to use. Use minimal privilege -- see [security.md](security.md). |
| `snowflake_warehouse` | No | `COMPUTE_WH` | Warehouse for Cortex model inference |
| `snowflake_database` | No | `""` | Optional default database |
| `snowflake_schema` | No | `""` | Optional default schema |
| `trigger_phrase` | No | `@cortex` | Phrase that triggers mention mode in PR comments |
| `prompt_file` | No | `""` | Path(s) to instruction files, one per line. Paths are relative to repo root. Files are concatenated in order. See [Custom instructions](#custom-instructions). |
| `prompt` | No | `""` | Inline instructions appended after any `prompt_file` content |
| `max_turns` | No | `5` | Max agentic turns (hard-capped at 15 regardless of this value) |
| `mode` | No | `auto` | `auto`, `review`, `mention`, or `fix` |
| `permissions` | No | `read-only` | `read-only` or `read-write` (enables auto-fix commits) |
| `track_progress` | No | `true` | Post a sticky progress comment during review |
| `model` | No | `auto` | Cortex model: `auto`, `claude-sonnet-4-6`, `claude-opus-4-6`, etc. |
| `github_token` | No | `${{ github.token }}` | Token for posting comments |

## Action outputs

| Output | Description |
|--------|-------------|
| `comment_id` | GitHub comment ID of the posted review |

## Required GitHub permissions

```yaml
permissions:
  contents: read        # Always required (checkout)
  pull-requests: write  # Required to post comments
  contents: write       # Only for read-write mode (auto-fix commits)
```

## Secrets setup

Add the following to your repository secrets (`Settings > Secrets and variables > Actions`):

| Secret | Value |
|--------|-------|
| `SNOWFLAKE_PRIVATE_KEY` | Full PEM content including `-----BEGIN...` and `-----END...` headers |
| `SNOWFLAKE_ACCOUNT` | Your Snowflake account identifier |
| `SNOWFLAKE_USER` | Your CI service user name |

## Custom instructions

Instructions are built in this order (each layer appended to the previous):

1. `AGENTS.md` in your repo root (read automatically by Cortex Code)
2. Files listed in `prompt_file` (concatenated in order)
3. Inline `prompt` input

This lets you separate stable team/project standards from per-workflow overrides.

### Using `prompt_file`

```yaml
- uses: anthu/cortex-code-action@v0.1.0
  with:
    # ...connection params...
    prompt_file: |
      .github/instructions/base.md
      .github/instructions/dbt-rules.md
```

Each line is a path relative to the repository root. Files are read and concatenated in order. A warning is logged for any file that doesn't exist (but the action continues).

### Using `prompt` (inline)

```yaml
- uses: anthu/cortex-code-action@v0.1.0
  with:
    # ...connection params...
    prompt: |
      This is a dbt project. Check that all models have at least one test.
      Flag any SQL without a WHERE clause limit on large tables.
```

### Combining both

When both are set, `prompt_file` content comes first, `prompt` is appended:

```yaml
- uses: anthu/cortex-code-action@v0.1.0
  with:
    # ...connection params...
    prompt_file: .github/instructions/team-standards.md
    prompt: "Also check for any hardcoded environment names in this PR."
```

## AGENTS.md support

If your repository contains an `AGENTS.md` file, Cortex Code automatically reads it as project-level instructions. This is the best place for permanent, repo-wide review guidelines that also apply when using Cortex Code locally.
