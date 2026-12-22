# moonshi-mcp

Official MCP server and portable agent skill for [Moonshi](https://moonshi.ink), a writing model built for posts, comments, replies, emails, and blogs without AI slop.

[![Moonshi MCP server](https://glama.ai/mcp/servers/abhinav-escp/moonshi-mcp/badges/card.svg)](https://glama.ai/mcp/servers/abhinav-escp/moonshi-mcp)

Let your coding or research agent (Claude Code, Cursor, Codex, Windsurf, OpenClaw, Antigravity) gather real facts from your repo, git log, metrics, or notes (or pass `research: true` for live web and X/Reddit/LinkedIn lookup), then hand the writing to Moonshi through MCP.

## Option 1: Hosted Remote MCP with 1-Click OAuth 2.1 (Recommended)

Moonshi hosts a stateless Streamable HTTP MCP server at `https://app.moonshi.ink/mcp` supporting OAuth 2.1 PKCE (`S256`) and Dynamic Client Registration (RFC 7591 / RFC 8414 / RFC 9728).

**Claude Code (1-click browser sign-in, no manual API key):**
```bash
claude mcp add --transport http moonshi https://app.moonshi.ink/mcp
```
Then run `/mcp` inside Claude Code, pick `moonshi`, and choose **Authenticate**. Your browser opens `https://app.moonshi.ink/oauth/authorize` to approve once; each connected client appears as a revocable key under **Settings > API**.

**Claude Code with static API key (for CI or headless setups):**
```bash
claude mcp add --transport http moonshi https://app.moonshi.ink/mcp \
  --header "Authorization: Bearer $MOONSHI_API_KEY"
```

**Cursor, Windsurf, Codex, or Antigravity (`mcp.json`):**
```json
{
  "mcpServers": {
    "moonshi": {
      "url": "https://app.moonshi.ink/mcp",
      "headers": {
        "Authorization": "Bearer ${MOONSHI_API_KEY}"
      }
    }
  }
}
```

## Option 2: Local Stdio MCP (`npx -y moonshi-mcp`)

For clients that prefer local stdio MCP servers (Claude Desktop, local scripts, or MCP registries):

```json
{
  "mcpServers": {
    "moonshi": {
      "command": "npx",
      "args": ["-y", "moonshi-mcp"],
      "env": {
        "MOONSHI_API_KEY": "msk_..."
      }
    }
  }
}
```

Zero runtime dependencies (requires Node.js 18+).

## Install the Agent Skill (`SKILL.md`)

Teach your agent when to call Moonshi and never to polish Moonshi's draft afterward:

```bash
# Via skills CLI
npx skills add abhinav-escp/moonshi-mcp

# Or curl directly from moonshi.ink
mkdir -p ~/.claude/skills/moonshi
curl -fsSL https://moonshi.ink/skill.md -o ~/.claude/skills/moonshi/SKILL.md
```

## Tools

| Tool | Cost | What it does |
|---|---|---|
| `moonshi_write` | Pay as you go (`$1 / $3` per 1M in / out tokens; `research: true` metered by actual research usage) | Draft a LinkedIn post, X post or thread, cold email, work email, Slack message, Show HN, Reddit post, comment, or blog post from real facts and notes. Pass `research: true` for live web + X/Reddit/LinkedIn research with verified sources. |
| `moonshi_rewrite` | Pay as you go (`$1 / $3` per 1M in / out tokens) | Tighten, de-slop, change tone, or pivot format on an existing draft while preserving facts, names, numbers, and links. |
| `moonshi_voice` | Free | Read (`action="get"`) or update (`action="set"`) your My Voice bio and up to 3 writing samples across Web App, API, and MCP. |
| `moonshi_balance` | Free | Check your remaining Moonshi credit balance, token pricing, and Research Mode status. |
| `moonshi_formats` | Free (public) | List supported formats, default lengths, and input guidelines. |

## Built-in Prompts (Slash Commands)

MCP clients like Claude Code and Cursor automatically expose 5 prompts:
- `linkedin_from_git`: draft a LinkedIn post from recent commits or diffs.
- `x_thread_from_notes`: turn rough notes into a 3-tweet X thread.
- `cold_email`: draft a direct cold email with value in line 1 and zero flattery.
- `de_slop`: strip AI phrasing from an existing draft via `moonshi_rewrite`.
- `setup_voice`: collect 2-3 writing samples and save them via `moonshi_voice`.

## Getting an API Key

1. Request access or sign in at [app.moonshi.ink](https://app.moonshi.ink).
2. Create an API key (`msk_...`) under **Settings > API**.
3. Save your bio and 2 writing samples under **Settings > Voice** (or via `moonshi_voice`) so Moonshi matches your tone automatically across web, API, and MCP.

## Pricing

Pay as you go, with no subscription: **$1.00 / 1M input tokens** and **$3.00 / 1M output tokens**. Optional `research: true` is metered directly from your Moonshi balance based on actual research API usage.

## Try Online & Inspect on Glama

You can browse Moonshi's MCP tools, check its registry score, and test it online using the [MCP Inspector](https://glama.ai/mcp/inspector) on the [Moonshi Glama MCP Server listing](https://glama.ai/mcp/servers/abhinav-escp/moonshi-mcp).

## Links

- Website: https://moonshi.ink
- Benchmarks & AI-Habit Audit: https://moonshi.ink/benchmarks/
- 6 Unedited Comparisons: https://moonshi.ink/comparisons/
- Moonshi vs Claude & Claude Code: https://moonshi.ink/comparisons/moonshi-vs-claude/
- Writing & Engineering Guides: https://moonshi.ink/writing/
- Glama MCP Listing: https://glama.ai/mcp/servers/abhinav-escp/moonshi-mcp
- Official MCP Registry: https://registry.modelcontextprotocol.io/v0.1/servers?search=moonshi
- npm Package: https://www.npmjs.com/package/moonshi-mcp
- MCP Guide: https://moonshi.ink/docs/guides/mcp/
- OpenAPI Spec: https://moonshi.ink/openapi.json
- LLMs.txt: https://moonshi.ink/llms.txt
- Discovery Card: https://moonshi.ink/.well-known/mcp.json
