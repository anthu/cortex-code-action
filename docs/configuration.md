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
| `prompt` | No | `""` | Custom review instructions appended to the system prompt |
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

Use the `prompt` input to add project-specific instructions:

```yaml
- uses: ahuck/cortex-code-action@v0.1.0
  with:
    # ...connection params...
    prompt: |
      This is a dbt project. Check that all models have at least one test.
      Flag any SQL without a WHERE clause limit on large tables.
      Ensure Streamlit apps use st.cache_data for all data-loading functions.
```

## AGENTS.md support

If your repository contains an `AGENTS.md` file, Cortex Code automatically reads it as project-level instructions. This is equivalent to the `prompt` input but can be committed to the repo.
