#!/usr/bin/env node
/**
 * Zero-dependency regression eval suite for Blitz (/api/chat).
 * Parses AI SDK v4 data-stream responses and prints a summary table.
 */

import fs from "node:fs";
import path from "node:path";

const DEFAULT_URL = "https://sports-llm-web.vercel.app";
const DEFAULT_DELAY_MS = 1500;
const DEFAULT_TIMEOUT_MS = 35000;
const DEFAULT_RETRY_AFTER_MS = 5000;
const MAX_RETRY_AFTER_MS = 30000;
const MIN_RETRY_AFTER_MS = 1000;
const DEFAULT_CASES_URL = new URL("../docs/eval/test-cases.json", import.meta.url);

const VALID_FANTASY_FORMATS = new Set(["PPR", "Half-PPR", "Standard"]);
const RAW_HTML_TAG_RE =
  /<\s*\/?\s*(?:br|div|table|thead|tbody|tfoot|tr|td|th|span|p|ul|ol|li|b|i|strong|em|h[1-6])\b[^>]*>/i;
const TABLE_SEPARATOR_RE = /^\s*\|?\s*:?-{2,}:?\s*(\|\s*:?-{2,}:?\s*)+\|?\s*$/m;

function printHelp() {
  console.log(`Usage: node scripts/eval-blitz.mjs [options]

Options:
  --url <baseUrl>    Target Blitz base URL (env: BLITZ_URL, default: ${DEFAULT_URL})
  --cases <path>     Path to test-cases.json (default: docs/eval/test-cases.json)
  --filter <id>      Run matching test case ID(s) (exact, substring, or comma-separated)
  --delay <ms>       Delay between requests in ms (default: ${DEFAULT_DELAY_MS})
  --timeout <ms>     Per-request timeout in ms (default: ${DEFAULT_TIMEOUT_MS})
  --dry-run          Validate test-cases.json schema without calling the live endpoint
  --verbose          Print assistant output preview for passing cases too
  -h, --help         Show this help message`);
}

function parseArgs(argv) {
  const opts = {
    url: process.env.BLITZ_URL || DEFAULT_URL,
    casesPath: null,
    filter: null,
    delayMs: DEFAULT_DELAY_MS,
    timeoutMs: DEFAULT_TIMEOUT_MS,
    dryRun: false,
    verbose: false,
    help: false,
  };

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--help" || arg === "-h") {
      opts.help = true;
    } else if (arg === "--dry-run") {
      opts.dryRun = true;
    } else if (arg === "--verbose") {
      opts.verbose = true;
    } else if (arg === "--url" || arg.startsWith("--url=")) {
      const value = arg.includes("=") ? arg.slice(arg.indexOf("=") + 1) : argv[++i];
      if (!value) throw new Error("Missing value for --url");
      opts.url = value;
    } else if (arg === "--cases" || arg.startsWith("--cases=")) {
      const value = arg.includes("=") ? arg.slice(arg.indexOf("=") + 1) : argv[++i];
      if (!value) throw new Error("Missing value for --cases");
      opts.casesPath = path.resolve(value);
    } else if (arg === "--filter" || arg.startsWith("--filter=")) {
      const value = arg.includes("=") ? arg.slice(arg.indexOf("=") + 1) : argv[++i];
      if (!value) throw new Error("Missing value for --filter");
      opts.filter = value;
    } else if (arg === "--delay" || arg.startsWith("--delay=")) {
      const value = arg.includes("=") ? arg.slice(arg.indexOf("=") + 1) : argv[++i];
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed < 0) {
        throw new Error(`Invalid --delay value "${value}" (expected non-negative integer ms)`);
      }
      opts.delayMs = parsed;
    } else if (arg === "--timeout" || arg.startsWith("--timeout=")) {
      const value = arg.includes("=") ? arg.slice(arg.indexOf("=") + 1) : argv[++i];
      const parsed = Number(value);
      if (!Number.isInteger(parsed) || parsed <= 0) {
        throw new Error(`Invalid --timeout value "${value}" (expected positive integer ms)`);
      }
      opts.timeoutMs = parsed;
    } else {
      throw new Error(`Unknown option: ${arg}`);
    }
  }

  opts.url = opts.url.replace(/\/+$/, "");
  return opts;
}

function isNonEmptyString(value) {
  return typeof value === "string" && value.trim().length > 0;
}

function isStringArray(value, requireNonEmptyStrings = true) {
  return (
    Array.isArray(value) &&
    value.every((item) =>
      requireNonEmptyStrings ? isNonEmptyString(item) : typeof item === "string"
    )
  );
}

function validateTestCases(data) {
  const errors = [];
  if (!Array.isArray(data) || data.length === 0) {
    return ["Root JSON value must be a non-empty array of test cases."];
  }

  const seenIds = new Set();

  data.forEach((tc, index) => {
    const label =
      tc && typeof tc === "object" && isNonEmptyString(tc.id)
        ? `Case "${tc.id}"`
        : `Case[${index}]`;

    if (!tc || typeof tc !== "object" || Array.isArray(tc)) {
      errors.push(`${label}: must be an object.`);
      return;
    }

    if (!isNonEmptyString(tc.id)) {
      errors.push(`${label}: "id" must be a non-empty string.`);
    } else if (seenIds.has(tc.id)) {
      errors.push(`${label}: duplicate "id".`);
    } else {
      seenIds.add(tc.id);
    }

    if (!isNonEmptyString(tc.category)) {
      errors.push(`${label}: "category" must be a non-empty string.`);
    }
    if (!isNonEmptyString(tc.prompt)) {
      errors.push(`${label}: "prompt" must be a non-empty string.`);
    }
    if (!isStringArray(tc.expectedTools)) {
      errors.push(`${label}: "expectedTools" must be an array of non-empty strings.`);
    }
    if (!isStringArray(tc.mustIncludeAny)) {
      errors.push(`${label}: "mustIncludeAny" must be an array of non-empty strings.`);
    }
    if (!isStringArray(tc.mustNotInclude)) {
      errors.push(`${label}: "mustNotInclude" must be an array of non-empty strings.`);
    }
    if (typeof tc.mustContainQuestion !== "boolean") {
      errors.push(`${label}: "mustContainQuestion" must be a boolean.`);
    }
    if (typeof tc.expectTable !== "boolean") {
      errors.push(`${label}: "expectTable" must be a boolean.`);
    }
    if (typeof tc.maxChars !== "number" || !Number.isFinite(tc.maxChars) || tc.maxChars <= 0) {
      errors.push(`${label}: "maxChars" must be a positive finite number.`);
    }

    if (tc.mustIncludeAll !== undefined && !isStringArray(tc.mustIncludeAll)) {
      errors.push(`${label}: optional "mustIncludeAll" must be an array of non-empty strings.`);
    }
    if (tc.forbiddenTools !== undefined && !isStringArray(tc.forbiddenTools)) {
      errors.push(`${label}: optional "forbiddenTools" must be an array of non-empty strings.`);
    }
    if (tc.notes !== undefined && typeof tc.notes !== "string") {
      errors.push(`${label}: optional "notes" must be a string.`);
    }
    if (tc.preferences !== undefined) {
      if (!tc.preferences || typeof tc.preferences !== "object" || Array.isArray(tc.preferences)) {
        errors.push(`${label}: optional "preferences" must be an object.`);
      } else {
        if (
          tc.preferences.favoriteTeams !== undefined &&
          !isStringArray(tc.preferences.favoriteTeams)
        ) {
          errors.push(`${label}: "preferences.favoriteTeams" must be an array of non-empty strings.`);
        }
        if (
          tc.preferences.fantasyFormat !== undefined &&
          !VALID_FANTASY_FORMATS.has(tc.preferences.fantasyFormat)
        ) {
          errors.push(
            `${label}: "preferences.fantasyFormat" must be one of PPR, Half-PPR, Standard.`
          );
        }
      }
    }
  });

  return errors;
}

function loadTestCases(casesPath) {
  const source = casesPath ?? DEFAULT_CASES_URL;
  const raw = fs.readFileSync(source, "utf8");
  const parsed = JSON.parse(raw);
  return { cases: parsed, sourceLabel: casesPath ?? path.join("docs", "eval", "test-cases.json") };
}

function filterTestCases(cases, filterExpr) {
  if (!filterExpr) return cases;
  const needles = filterExpr
    .split(",")
    .map((part) => part.trim().toLowerCase())
    .filter(Boolean);
  if (needles.length === 0) return cases;

  const exactMatches = cases.filter((tc) => needles.includes(tc.id.toLowerCase()));
  if (exactMatches.length > 0) return exactMatches;

  return cases.filter((tc) =>
    needles.some((needle) => tc.id.toLowerCase().includes(needle))
  );
}

function parseDataStream(rawText) {
  const textParts = [];
  const toolCalls = [];
  const toolResults = [];
  const errors = [];
  let finish = null;

  const lines = rawText.split(/\r?\n/);
  for (const line of lines) {
    if (!line) continue;
    const colonIndex = line.indexOf(":");
    if (colonIndex === -1) continue;

    const code = line.slice(0, colonIndex);
    const payloadRaw = line.slice(colonIndex + 1);

    let payload;
    try {
      payload = JSON.parse(payloadRaw);
    } catch {
      if (code === "3") {
        errors.push(payloadRaw);
      }
      continue;
    }

    switch (code) {
      case "0":
        if (typeof payload === "string") {
          textParts.push(payload);
        }
        break;
      case "3":
        errors.push(typeof payload === "string" ? payload : JSON.stringify(payload));
        break;
      case "9":
        if (payload && typeof payload === "object") {
          toolCalls.push(payload);
        }
        break;
      case "a":
        if (payload && typeof payload === "object") {
          toolResults.push(payload);
        }
        break;
      case "d":
        finish = payload;
        break;
      default:
        break;
    }
  }

  return {
    text: textParts.join(""),
    toolCalls,
    toolResults,
    finish,
    errors,
  };
}

function parseRetryAfterMs(headerValue) {
  if (!headerValue) return DEFAULT_RETRY_AFTER_MS;
  const trimmed = headerValue.trim();
  const seconds = Number(trimmed);
  if (Number.isFinite(seconds) && seconds >= 0) {
    return Math.min(MAX_RETRY_AFTER_MS, Math.max(MIN_RETRY_AFTER_MS, Math.round(seconds * 1000)));
  }
  const dateMs = Date.parse(trimmed);
  if (Number.isFinite(dateMs)) {
    const delta = dateMs - Date.now();
    return Math.min(MAX_RETRY_AFTER_MS, Math.max(MIN_RETRY_AFTER_MS, delta));
  }
  return DEFAULT_RETRY_AFTER_MS;
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function fetchChatWithRetry(endpoint, payload, timeoutMs) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    const startMs = Date.now();
    let res;
    let bodyText = "";

    try {
      res = await fetch(endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "text/plain, text/event-stream, */*",
        },
        body: JSON.stringify(payload),
        signal: controller.signal,
      });
      bodyText = await res.text();
    } finally {
      clearTimeout(timer);
    }

    const latencyMs = Date.now() - startMs;

    if (res.status === 429 && attempt === 0) {
      const waitMs = parseRetryAfterMs(res.headers.get("retry-after"));
      process.stdout.write(
        `\n  [429] Rate limited; retrying once in ${(waitMs / 1000).toFixed(1)}s... `
      );
      await sleep(waitMs);
      continue;
    }

    return { status: res.status, bodyText, latencyMs, retried: attempt > 0 };
  }

  throw new Error("Unexpected retry loop exit");
}

function evaluateCase(tc, outcome) {
  const failures = [];
  const { status, parsed, networkError, bodyText } = outcome;

  if (networkError) {
    failures.push(`request error: ${networkError}`);
    return { passed: false, failures, toolsCalled: [] };
  }

  if (status !== 200) {
    const snippet = (bodyText || "").replace(/\s+/g, " ").trim().slice(0, 120);
    failures.push(`HTTP ${status}${snippet ? ` (${snippet})` : ""}`);
    return { passed: false, failures, toolsCalled: [] };
  }

  const toolsCalled = parsed.toolCalls
    .map((call) => call.toolName)
    .filter((name) => typeof name === "string" && name.length > 0);
  const toolSet = new Set(toolsCalled);
  const text = parsed.text || "";
  const lowerText = text.toLowerCase();

  if (parsed.errors.length > 0) {
    failures.push(`stream error: ${parsed.errors[0]}`);
  }
  if (text.trim().length === 0) {
    failures.push("empty assistant response");
  }

  for (const expected of tc.expectedTools) {
    if (!toolSet.has(expected)) {
      failures.push(`missing tool "${expected}"`);
    }
  }

  if (Array.isArray(tc.forbiddenTools)) {
    for (const forbidden of tc.forbiddenTools) {
      if (toolSet.has(forbidden)) {
        failures.push(`unexpected tool "${forbidden}"`);
      }
    }
  }

  if (tc.mustIncludeAny.length > 0) {
    const matchedAny = tc.mustIncludeAny.some((needle) =>
      lowerText.includes(needle.toLowerCase())
    );
    if (!matchedAny) {
      failures.push(`missing any of [${tc.mustIncludeAny.join(", ")}]`);
    }
  }

  if (Array.isArray(tc.mustIncludeAll)) {
    for (const needle of tc.mustIncludeAll) {
      if (!lowerText.includes(needle.toLowerCase())) {
        failures.push(`missing "${needle}"`);
      }
    }
  }

  for (const banned of tc.mustNotInclude) {
    if (lowerText.includes(banned.toLowerCase())) {
      failures.push(`contains forbidden "${banned}"`);
    }
  }

  const htmlMatch = text.match(RAW_HTML_TAG_RE);
  if (htmlMatch) {
    failures.push(`raw HTML tag "${htmlMatch[0]}"`);
  }

  if (tc.expectTable) {
    const hasPipe = text.includes("|");
    const hasSeparator = TABLE_SEPARATOR_RE.test(text);
    if (!hasPipe || !hasSeparator) {
      failures.push("expected Markdown table");
    }
  }

  if (tc.mustContainQuestion && !text.includes("?")) {
    failures.push("expected clarifying question (?)");
  }

  if (text.length > tc.maxChars) {
    failures.push(`too long (${text.length} > ${tc.maxChars} chars)`);
  }

  return {
    passed: failures.length === 0,
    failures,
    toolsCalled,
  };
}

function truncate(str, maxLen) {
  if (str.length <= maxLen) return str;
  return `${str.slice(0, maxLen - 3)}...`;
}

function formatSummaryTable(rows) {
  const columns = [
    { key: "id", header: "ID", min: 10, max: 24 },
    { key: "status", header: "Status", min: 6, max: 6 },
    { key: "latency", header: "Latency", min: 7, max: 10 },
    { key: "chars", header: "Chars", min: 5, max: 8 },
    { key: "tools", header: "Tools Called", min: 12, max: 32 },
    { key: "failures", header: "Failed Checks", min: 13, max: 52 },
  ];

  const widths = columns.map((col) => {
    const maxData = rows.reduce((acc, row) => Math.max(acc, String(row[col.key]).length), 0);
    return Math.min(col.max, Math.max(col.min, col.header.length, maxData));
  });

  const renderRow = (values) =>
    values.map((val, i) => truncate(String(val), widths[i]).padEnd(widths[i])).join(" | ");

  const headerLine = renderRow(columns.map((c) => c.header));
  const sepLine = widths.map((w) => "-".repeat(w)).join("-+-");
  const bodyLines = rows.map((row) => renderRow(columns.map((c) => row[c.key])));

  return [headerLine, sepLine, ...bodyLines].join("\n");
}

function formatPreview(text, maxLen = 240) {
  const collapsed = (text || "").replace(/\s+/g, " ").trim();
  return truncate(collapsed || "(empty)", maxLen);
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv.slice(2));
  } catch (err) {
    console.error(`Argument error: ${err.message}`);
    process.exitCode = 1;
    return;
  }

  if (opts.help) {
    printHelp();
    return;
  }

  let loaded;
  try {
    loaded = loadTestCases(opts.casesPath);
  } catch (err) {
    console.error(`Failed to load test cases: ${err.message}`);
    process.exitCode = 1;
    return;
  }

  const schemaErrors = validateTestCases(loaded.cases);
  if (schemaErrors.length > 0) {
    console.error(`Schema validation failed for ${loaded.sourceLabel}:`);
    for (const err of schemaErrors) {
      console.error(`  - ${err}`);
    }
    process.exitCode = 1;
    return;
  }

  const selected = filterTestCases(loaded.cases, opts.filter);
  if (selected.length === 0) {
    console.error(`No test cases matched --filter "${opts.filter}".`);
    process.exitCode = 1;
    return;
  }

  if (opts.dryRun) {
    console.log(
      `Schema OK: ${loaded.cases.length} valid test case(s) in ${loaded.sourceLabel}` +
        (opts.filter ? ` (${selected.length} matched --filter "${opts.filter}")` : "")
    );
    const previewRows = selected.map((tc) => ({
      id: tc.id,
      status: "VALID",
      latency: "-",
      chars: `<=${tc.maxChars}`,
      tools: tc.expectedTools.length > 0 ? tc.expectedTools.join(", ") : "(any)",
      failures: [
        tc.expectTable ? "table" : null,
        tc.mustContainQuestion ? "question" : null,
        tc.preferences ? "prefs" : null,
        tc.forbiddenTools?.length ? `no:${tc.forbiddenTools.join("/")}` : null,
      ]
        .filter(Boolean)
        .join(", ") || "-",
    }));
    console.log("");
    console.log(
      formatSummaryTable(previewRows).replace("Failed Checks", "Checks       ")
    );
    return;
  }

  const endpoint = `${opts.url}/api/chat`;
  console.log(
    `Running ${selected.length} Blitz eval case(s) against ${endpoint} (delay: ${opts.delayMs}ms)`
  );
  console.log("");

  const results = [];
  const startedAt = Date.now();

  for (let i = 0; i < selected.length; i += 1) {
    const tc = selected[i];
    if (i > 0 && opts.delayMs > 0) {
      await sleep(opts.delayMs);
    }

    const payload = {
      messages: [{ role: "user", content: tc.prompt }],
    };
    if (tc.preferences) {
      payload.preferences = tc.preferences;
    }

    process.stdout.write(`[${i + 1}/${selected.length}] ${tc.id} ... `);

    let outcome;
    try {
      const response = await fetchChatWithRetry(endpoint, payload, opts.timeoutMs);
      const parsed = parseDataStream(response.bodyText);
      outcome = { ...response, parsed, networkError: null };
    } catch (err) {
      const message =
        err && err.name === "AbortError"
          ? `timed out after ${opts.timeoutMs}ms`
          : err instanceof Error
            ? err.message
            : String(err);
      outcome = { status: 0, bodyText: "", latencyMs: 0, parsed: null, networkError: message };
    }

    const evalResult = evaluateCase(tc, outcome);
    const charCount = outcome.parsed ? outcome.parsed.text.length : 0;
    const statusLabel = evalResult.passed ? "PASS" : "FAIL";
    const latencyLabel = outcome.latencyMs > 0 ? `${outcome.latencyMs}ms` : "-";
    const uniqueTools = [...new Set(evalResult.toolsCalled)];
    console.log(`${statusLabel} (${latencyLabel}, ${charCount} chars)`);

    results.push({
      tc,
      outcome,
      evalResult,
      tableRow: {
        id: tc.id,
        status: statusLabel,
        latency: latencyLabel,
        chars: charCount,
        tools: uniqueTools.length > 0 ? uniqueTools.join(", ") : "-",
        failures: evalResult.failures.length > 0 ? evalResult.failures.join("; ") : "-",
      },
    });
  }

  const totalSec = ((Date.now() - startedAt) / 1000).toFixed(1);
  const passedCount = results.filter((r) => r.evalResult.passed).length;
  const failedResults = results.filter((r) => !r.evalResult.passed);

  console.log("");
  console.log(formatSummaryTable(results.map((r) => r.tableRow)));
  console.log("");

  if (failedResults.length > 0) {
    console.log("Failure Details:");
    for (const r of failedResults) {
      console.log(`- ${r.tc.id}: ${r.evalResult.failures.join("; ")}`);
      if (r.outcome.parsed) {
        console.log(`  Preview: ${formatPreview(r.outcome.parsed.text)}`);
      }
    }
    console.log("");
  }

  if (opts.verbose) {
    const passingResults = results.filter((r) => r.evalResult.passed);
    if (passingResults.length > 0) {
      console.log("Passing Previews:");
      for (const r of passingResults) {
        console.log(`- ${r.tc.id}: ${formatPreview(r.outcome.parsed.text)}`);
      }
      console.log("");
    }
  }

  console.log(
    `Summary: ${passedCount}/${results.length} passed, ${failedResults.length} failed (${totalSec}s) -> ${endpoint}`
  );

  if (failedResults.length > 0) {
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(`Unexpected error: ${err instanceof Error ? err.stack || err.message : err}`);
  process.exitCode = 1;
});
