#!/usr/bin/env node
/**
 * moonshi-mcp: zero-dependency stdio MCP bridge for Moonshi (https://app.moonshi.ink/mcp).
 *
 * Reads newline-delimited JSON-RPC 2.0 messages on stdin and writes JSON-RPC 2.0 responses to stdout.
 * Diagnostic messages go strictly to stderr so stdout stays a clean MCP transport stream.
 *
 * Environment variables:
 *   MOONSHI_API_KEY   Your Moonshi API key (msk_...) from https://app.moonshi.ink/settings/api
 *   MOONSHI_MCP_URL   Optional override for the remote MCP endpoint (default: https://app.moonshi.ink/mcp)
 *   MOONSHI_TIMEOUT   Optional HTTP timeout in ms (default: 150000)
 */
import readline from 'node:readline';

const VERSION = '1.1.0';
const SUPPORTED_VERSIONS = new Set(['2025-03-26', '2024-11-05']);
const DEFAULT_PROTOCOL = '2025-03-26';

const args = process.argv.slice(2);
if (args.includes('--version') || args.includes('-v')) {
  process.stdout.write(`moonshi-mcp ${VERSION}\n`);
  process.exit(0);
}
if (args.includes('--help') || args.includes('-h')) {
  process.stdout.write(
    [
      `moonshi-mcp v${VERSION} (stdio MCP server for Moonshi)`,
      '',
      'Usage:',
      '  MOONSHI_API_KEY=msk_... npx -y moonshi-mcp',
      '',
      'Options:',
      '  --url <url>      Remote MCP endpoint (default: https://app.moonshi.ink/mcp)',
      '  --version, -v    Print version and exit',
      '  --help, -h       Show this help text',
      '',
      'Docs: https://moonshi.ink/docs/guides/mcp/',
    ].join('\n') + '\n',
  );
  process.exit(0);
}

function argValue(flag) {
  const idx = args.indexOf(flag);
  return idx !== -1 && idx + 1 < args.length ? args[idx + 1] : null;
}

const MCP_URL = (argValue('--url') || process.env.MOONSHI_MCP_URL || 'https://app.moonshi.ink/mcp').trim();
const API_KEY = (process.env.MOONSHI_API_KEY || '').trim();
const TIMEOUT_MS = Math.max(10_000, Number(process.env.MOONSHI_TIMEOUT || 150_000) || 150_000);

const FORMAT_GUIDE = {
  linkedin: { default_length: 'up to 180 words', notes: 'Plain prose, short paragraphs, no emoji bullets, no engagement-bait closers.' },
  x: { default_length: 'under 280 characters', notes: 'One punchy self-contained post, no hashtags.' },
  x_thread: { default_length: '3 posts, under 280 chars each', notes: 'Labeled 1/3, 2/3, 3/3.' },
  cold_email: { default_length: '60-110 words + plain Subject line', notes: 'Direct on value and impact in line 1, zero flattery.' },
  email: { default_length: 'up to 60 words + Subject line', notes: 'Clear, plain work email or reply.' },
  slack: { default_length: 'up to 60 words', notes: 'Short chat message, no Subject line, no filler.' },
  blog: { default_length: '150-500 words', notes: 'Grounded essay or blog post from your real notes and angle.' },
  hn: { default_length: 'up to 165 words (post) / 110 words (comment)', notes: 'Plain Show HN or comment style, concrete technical details, zero hype.' },
  reddit: { default_length: 'up to 150 words (post) / 70 words (comment)', notes: 'Conversational peer tone, no promo language.' },
  comment: { default_length: 'up to 50 words', notes: 'Direct reply to a post or comment.' },
};

const LOCAL_TOOLS = [
  {
    name: 'moonshi_write',
    description:
      'Write a human-sounding LinkedIn post, X post/thread, cold or work email, Slack message, blog post, ' +
      'HN/Reddit post, or reply using Moonshi (moonshi-v1.1). Gather real facts, numbers, names, links, ' +
      'and the user\'s take BEFORE calling this tool, or pass research=true to run live web and social research ' +
      'first (billed from the user\'s Moonshi balance). Return Moonshi\'s draft verbatim without rewording it.',
    annotations: {
      title: 'Write with Moonshi',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: true,
    },
    inputSchema: {
      type: 'object',
      properties: {
        prompt: {
          type: 'string',
          description: "Plain notes, facts, numbers, names, links, angle, and any constraints (e.g. 'no hashtags', 'sign off as Alex').",
        },
        format: {
          type: 'string',
          enum: Object.keys(FORMAT_GUIDE),
          description: 'Target channel/format (optional if already named in prompt).',
        },
        length: {
          type: 'string',
          description: "Optional length constraint, e.g. 'under 120 words' or 'under 250 characters'.",
        },
        model: {
          type: 'string',
          description: 'Model id (defaults to moonshi-v1.1).',
        },
        drafts: {
          type: 'integer',
          minimum: 1,
          maximum: 3,
          description: 'Internal candidate drafts to pick from (1-3; default 1 for faster agent calls).',
        },
        use_voice: {
          type: 'boolean',
          description: "Apply the account's saved My Voice bio and samples when enabled (default true).",
        },
        research: {
          type: 'boolean',
          description:
            'When true, runs live web + X/Reddit/LinkedIn research before drafting and returns verified sources in structuredContent. Deducted from your Moonshi balance based on actual usage (default false).',
        },
      },
      required: ['prompt'],
    },
  },
  {
    name: 'moonshi_rewrite',
    description:
      'Rewrite, tighten, de-slop, change tone, or pivot format on an existing draft while preserving all ' +
      'real facts, numbers, names, and links. Return Moonshi\'s output verbatim without polishing it.',
    annotations: {
      title: 'Rewrite with Moonshi',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: false,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      properties: {
        draft: {
          type: 'string',
          description: 'The existing draft text to rewrite or adapt.',
        },
        instruction: {
          type: 'string',
          description: "What to change, e.g. 'make it more casual', 'cut in half', 'turn into a cold email'.",
        },
        format: {
          type: 'string',
          enum: Object.keys(FORMAT_GUIDE),
          description: 'Optional target channel/format if pivoting.',
        },
        model: {
          type: 'string',
          description: 'Model id (defaults to moonshi-v1.1).',
        },
        drafts: {
          type: 'integer',
          minimum: 1,
          maximum: 3,
          description: 'Internal candidate drafts to pick from (1-3; default 1).',
        },
        use_voice: {
          type: 'boolean',
          description: "Apply the account's saved My Voice bio and samples when enabled (default true).",
        },
      },
      required: ['draft', 'instruction'],
    },
  },
  {
    name: 'moonshi_voice',
    description:
      "Read or update the account's saved My Voice profile (bio + up to 3 writing samples) so Moonshi matches " +
      "the user's natural tone automatically across Web App, API, and MCP. Free (no model call).",
    annotations: {
      title: 'Manage Moonshi My Voice',
      readOnlyHint: false,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      properties: {
        action: {
          type: 'string',
          enum: ['get', 'set'],
          description: "'get' reads the current My Voice profile (default); 'set' saves updates.",
        },
        enabled: {
          type: 'boolean',
          description: "For action='set': whether to apply My Voice automatically on drafts.",
        },
        bio: {
          type: 'string',
          description: "For action='set': short bio, role, audience, or tone notes (max 1500 chars).",
        },
        samples: {
          type: 'array',
          items: { type: 'string' },
          maxItems: 3,
          description: "For action='set': up to 3 real past posts/emails written by the user (max 2500 chars each).",
        },
      },
    },
  },
  {
    name: 'moonshi_balance',
    description:
      "Check the authenticated account's remaining Moonshi credit balance, token pricing, and whether live " +
      'Research Mode is enabled. Free and instant.',
    annotations: {
      title: 'Check Moonshi Balance',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
  {
    name: 'moonshi_formats',
    description: "List Moonshi's supported writing formats, typical lengths, and input guidelines (free, instant).",
    annotations: {
      title: 'List Moonshi Formats',
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    inputSchema: {
      type: 'object',
      properties: {},
    },
  },
];

const LOCAL_PROMPTS = [
  {
    name: 'linkedin_from_git',
    description: 'Turn recent git commits, a shipped feature, or repo metrics into a human-sounding LinkedIn post using Moonshi.',
    arguments: [
      { name: 'angle', description: 'Optional personal angle, lesson, or takeaway to highlight.', required: false },
      { name: 'length', description: "Optional length constraint (e.g. 'under 130 words').", required: false },
    ],
  },
  {
    name: 'x_thread_from_notes',
    description: 'Turn rough notes or a feature launch into a crisp 3-tweet X thread via Moonshi.',
    arguments: [
      { name: 'topic', description: 'Real facts, numbers, links, or notes to turn into a thread.', required: true },
    ],
  },
  {
    name: 'cold_email',
    description: 'Draft a short, direct cold email with value in line 1 and zero flattery via Moonshi.',
    arguments: [
      { name: 'recipient', description: 'Who you are emailing and their role/company.', required: true },
      { name: 'offer', description: 'Exact impact, proof, or value you can deliver.', required: true },
    ],
  },
  {
    name: 'de_slop',
    description: 'Strip AI phrasing and stiff filler from an existing draft while preserving all real facts, numbers, and links.',
    arguments: [
      { name: 'draft', description: 'Existing draft text to de-slop.', required: true },
      { name: 'tone', description: "Optional tone or length tweak (e.g. 'more casual', 'cut in half').", required: false },
    ],
  },
  {
    name: 'setup_voice',
    description: "Inspect 2-3 real writing samples from the user or workspace and save them to Moonshi's My Voice profile.",
    arguments: [
      { name: 'bio', description: 'Optional short bio, role, or tone notes.', required: false },
    ],
  },
];

function renderLocalPrompt(name, pArgs = {}) {
  if (name === 'linkedin_from_git') {
    const angle = String(pArgs.angle || '').trim();
    const length = String(pArgs.length || '').trim() || 'under 140 words';
    const angleLine = angle ? ` Emphasize this angle: ${angle}.` : '';
    return {
      description: 'Draft a LinkedIn post from real workspace/git facts via Moonshi.',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              '1. Inspect the recent git commits, diff, or relevant files in this workspace to gather concrete facts, exact numbers, before/after changes, and links.\n' +
              `2. Call the Moonshi MCP tool \`moonshi_write\` with \`format='linkedin'\`, \`length='${length}'\`, and those plain facts in \`prompt\`.${angleLine}\n` +
              "3. Return Moonshi's draft VERBATIM to the user without polishing or rewording it.",
          },
        },
      ],
    };
  }
  if (name === 'x_thread_from_notes') {
    const topic = String(pArgs.topic || '').trim();
    if (!topic) return null;
    return {
      description: 'Draft a 3-tweet X thread via Moonshi.',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              "Call the Moonshi MCP tool `moonshi_write` with `format='x_thread'` using these notes and facts. " +
              'If live external data is needed to verify numbers, set `research=true`. ' +
              "Return Moonshi's draft VERBATIM without polishing it.\n\nNotes:\n" +
              topic,
          },
        },
      ],
    };
  }
  if (name === 'cold_email') {
    const recipient = String(pArgs.recipient || '').trim();
    const offer = String(pArgs.offer || '').trim();
    if (!recipient || !offer) return null;
    return {
      description: 'Draft a direct cold email via Moonshi.',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              "Call the Moonshi MCP tool `moonshi_write` with `format='cold_email'` and `length='under 100 words'`. " +
              'Lead directly with the concrete value/impact in line 1, zero flattery, plain Subject line. ' +
              "Return Moonshi's draft VERBATIM without polishing it.\n\n" +
              `Recipient: ${recipient}\nImpact / offer: ${offer}`,
          },
        },
      ],
    };
  }
  if (name === 'de_slop') {
    const draft = String(pArgs.draft || '').trim();
    if (!draft) return null;
    const tone = String(pArgs.tone || '').trim();
    const inst = `Remove AI phrasing, filler, and stiff transitions while keeping every real fact, number, name, and link. ${tone}`.trim();
    return {
      description: 'De-slop an existing draft via Moonshi.',
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              `Call the Moonshi MCP tool \`moonshi_rewrite\` with \`instruction='${inst}'\` and the draft below. ` +
              "Return Moonshi's output VERBATIM without re-editing it.\n\nDraft:\n" +
              draft,
          },
        },
      ],
    };
  }
  if (name === 'setup_voice') {
    const bio = String(pArgs.bio || '').trim();
    const bioHint = bio ? ` Use this bio: ${bio}` : ' Ask the user for a 1-2 line bio if not found in the workspace.';
    return {
      description: "Configure Moonshi's My Voice profile from real writing samples.",
      messages: [
        {
          role: 'user',
          content: {
            type: 'text',
            text:
              "1. Call `moonshi_voice` with `action='get'` to see the user's current My Voice profile.\n" +
              `2. Collect 2-3 real writing samples from the user or workspace (posts, emails, README prose written by them).${bioHint}\n` +
              "3. Confirm the bio and samples with the user, then call `moonshi_voice` with `action='set'`, `enabled=true`, `bio`, and `samples` so all future Moonshi drafts match their natural voice.",
          },
        },
      ],
    };
  }
  return null;
}

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

function ok(id, result) {
  return { jsonrpc: '2.0', id, result };
}

function err(id, code, message, data) {
  const e = { code, message };
  if (data !== undefined) e.data = data;
  return { jsonrpc: '2.0', id, error: e };
}

function localFallback(msg) {
  const { id, method, params } = msg;
  const p = params && typeof params === 'object' ? params : {};
  if (method === 'initialize') {
    const reqVer = typeof p.protocolVersion === 'string' ? p.protocolVersion : DEFAULT_PROTOCOL;
    const proto = SUPPORTED_VERSIONS.has(reqVer) ? reqVer : DEFAULT_PROTOCOL;
    return ok(id, {
      protocolVersion: proto,
      capabilities: { tools: { listChanged: false }, prompts: { listChanged: false } },
      serverInfo: { name: 'moonshi', version: VERSION },
      instructions:
        'Use moonshi_write or moonshi_rewrite for human-facing posts, emails, replies, Slack updates, and blogs. ' +
        'Gather real facts first (or pass research=true to run Moonshi live web and social research, billed from Moonshi balance), ' +
        "and return Moonshi's draft verbatim without polishing it.",
    });
  }
  if (method === 'ping') {
    return ok(id, {});
  }
  if (method === 'tools/list') {
    return ok(id, { tools: LOCAL_TOOLS });
  }
  if (method === 'prompts/list') {
    return ok(id, { prompts: LOCAL_PROMPTS });
  }
  if (method === 'prompts/get') {
    const pname = p.name;
    if (typeof pname !== 'string' || !LOCAL_PROMPTS.some((x) => x.name === pname)) {
      return err(id, -32602, `Unknown prompt: ${String(pname)}`);
    }
    const rendered = renderLocalPrompt(pname, p.arguments && typeof p.arguments === 'object' ? p.arguments : {});
    if (!rendered) {
      return err(id, -32602, `Missing required arguments for prompt ${pname}`);
    }
    return ok(id, rendered);
  }
  if (method === 'tools/call' && p.name === 'moonshi_formats') {
    const lines = Object.entries(FORMAT_GUIDE).map(
      ([k, v]) => `- ${k} (${v.default_length}): ${v.notes}`,
    );
    return ok(id, {
      content: [{ type: 'text', text: lines.join('\n') }],
      structuredContent: { formats: FORMAT_GUIDE },
      isError: false,
    });
  }
  return null;
}

async function forwardRemote(msg) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);
  try {
    const headers = {
      'Content-Type': 'application/json',
      Accept: 'application/json',
      'User-Agent': `moonshi-mcp/${VERSION}`,
    };
    if (API_KEY) {
      headers.Authorization = `Bearer ${API_KEY}`;
    }
    const res = await fetch(MCP_URL, {
      method: 'POST',
      headers,
      body: JSON.stringify(msg),
      signal: controller.signal,
    });
    if (res.status === 202 || res.status === 204) {
      return null;
    }
    const text = await res.text();
    let parsed = null;
    try {
      parsed = text ? JSON.parse(text) : null;
    } catch {
      parsed = null;
    }
    if (parsed && parsed.jsonrpc === '2.0') {
      return parsed;
    }
    const detail = (parsed && parsed.error && parsed.error.message) || text.slice(0, 300) || `HTTP ${res.status}`;
    if (msg.method === 'tools/call') {
      return ok(msg.id, {
        content: [{ type: 'text', text: `Moonshi API error (${res.status}): ${detail}` }],
        isError: true,
      });
    }
    return err(msg.id ?? null, -32000, `Remote MCP error (${res.status}): ${detail}`);
  } catch (e) {
    const reason = e && e.name === 'AbortError' ? `Request timed out after ${Math.round(TIMEOUT_MS / 1000)}s` : String(e?.message || e);
    if (msg.method === 'tools/call') {
      return ok(msg.id, {
        content: [{ type: 'text', text: `Failed to reach ${MCP_URL}: ${reason}` }],
        isError: true,
      });
    }
    return err(msg.id ?? null, -32000, `Network error contacting ${MCP_URL}: ${reason}`);
  } finally {
    clearTimeout(timer);
  }
}

async function handleMessage(rawLine) {
  const trimmed = rawLine.trim();
  if (!trimmed) return;
  let msg;
  try {
    msg = JSON.parse(trimmed);
  } catch {
    send(err(null, -32700, 'Parse error: invalid JSON'));
    return;
  }
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) {
    send(err(null, -32600, 'Invalid Request: expected JSON-RPC object'));
    return;
  }
  const hasId = Object.prototype.hasOwnProperty.call(msg, 'id') && msg.id !== undefined;
  if (msg.method === 'notifications/initialized' || !hasId) {
    return;
  }

  // Always answer metadata / free discovery calls locally when MOONSHI_API_KEY is unset
  // (keeps MCP registry probes and client tool discovery working out of the box).
  if (!API_KEY) {
    const local = localFallback(msg);
    if (local) {
      send(local);
      return;
    }
    if (msg.method === 'tools/call') {
      send(
        ok(msg.id, {
          content: [
            {
              type: 'text',
              text: 'MOONSHI_API_KEY is not set. Create a key at https://app.moonshi.ink/settings/api and set MOONSHI_API_KEY=msk_... in your MCP config.',
            },
          ],
          isError: true,
        }),
      );
      return;
    }
    send(err(msg.id, -32601, `Method not found: ${String(msg.method)}`));
    return;
  }

  const reply = await forwardRemote(msg);
  if (reply !== null) {
    send(reply);
  }
}

const rl = readline.createInterface({ input: process.stdin, crlfDelay: Infinity });
const pending = new Set();

rl.on('line', (line) => {
  const p = handleMessage(line)
    .catch((e) => {
      process.stderr.write(`[moonshi-mcp] unhandled error: ${String(e?.stack || e)}\n`);
    })
    .finally(() => pending.delete(p));
  pending.add(p);
});

rl.on('close', async () => {
  if (pending.size > 0) {
    await Promise.allSettled([...pending]);
  }
  process.exit(0);
});
