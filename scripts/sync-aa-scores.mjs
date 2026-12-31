#!/usr/bin/env node
// Delta-syncs Artificial Analysis scores when OpenRouter adds new tool models (or with --force).

import * as NodeFS from "node:fs";
import * as NodeOS from "node:os";
import * as NodePath from "node:path";
import * as NodeURL from "node:url";

const __dirname = NodePath.dirname(NodeURL.fileURLToPath(import.meta.url));
const REPO_ROOT = NodePath.resolve(__dirname, "..");
const PUBLIC_OUT = NodePath.join(REPO_ROOT, "apps", "web", "public", "aa-scores.json");
const DIST_OUT = NodePath.join(REPO_ROOT, "apps", "web", "dist", "aa-scores.json");
const DEFAULT_KEY_FILE = NodePath.join(NodeOS.homedir(), ".config", "t3code-mods", "aa-api-key");

const OPENROUTER_MODELS_URL = "https://openrouter.ai/api/v1/models";
const AA_FREE_MODELS_URL = "https://artificialanalysis.ai/api/v2/language/models/free";
const VARIANT_SUFFIX_RE = /:(?:batch|tee|nitro|floor|online|exacto)$/iu;
const ISO_DATE_SNAPSHOT_RE = /-20\d{6}$/u;
const EFFORT_SUFFIX_RE =
  /-(?:xhigh|high|medium|low|max|minimal|none|adaptive|reasoning|non-reasoning|thinking|preview|instruct|chat)$/iu;

function readApiKey() {
  const fromEnv = process.env.ARTIFICIAL_ANALYSIS_API_KEY?.trim();
  if (fromEnv) return fromEnv;
  if (NodeFS.existsSync(DEFAULT_KEY_FILE)) {
    const fromFile = NodeFS.readFileSync(DEFAULT_KEY_FILE, "utf8").trim();
    if (fromFile) return fromFile;
  }
  return null;
}

function normalizeKey(value) {
  return String(value || "")
    .trim()
    .toLowerCase()
    .replace(/:free$|:beta$|:extended$/u, "")
    .replace(/(\d)-(\d)/gu, "$1.$2")
    .replace(/(\d)-(\d)/gu, "$1.$2");
}

function stripEffortSuffixes(normalizedSlug) {
  let current = normalizedSlug;
  for (let i = 0; i < 3; i += 1) {
    const next = current.replace(EFFORT_SUFFIX_RE, "");
    if (next === current) break;
    current = next;
  }
  return current;
}

async function fetchOpenRouterToolIds() {
  const res = await fetch(OPENROUTER_MODELS_URL, { headers: { Accept: "application/json" } });
  if (!res.ok) {
    throw new Error(`OpenRouter fetch failed: HTTP ${res.status}`);
  }
  const json = await res.json();
  const data = Array.isArray(json.data) ? json.data : [];
  const allIds = new Set(
    data.map((m) => (typeof m.id === "string" ? m.id.trim().toLowerCase() : "")),
  );
  const ids = [];
  for (const item of data) {
    const id = typeof item.id === "string" ? item.id.trim() : "";
    if (!id || id.startsWith("~") || VARIANT_SUFFIX_RE.test(id)) continue;
    const params = Array.isArray(item.supported_parameters) ? item.supported_parameters : [];
    if (!params.includes("tools")) continue;
    if (ISO_DATE_SNAPSHOT_RE.test(id)) {
      const undated = id.replace(ISO_DATE_SNAPSHOT_RE, "").toLowerCase();
      if (allIds.has(undated)) continue;
    }
    ids.push(id.toLowerCase());
  }
  ids.sort();
  return ids;
}

async function fetchAllArtificialAnalysisModels(apiKey) {
  const all = [];
  let page = 1;
  let totalPages = 1;
  while (page <= totalPages && page <= 20) {
    const url = `${AA_FREE_MODELS_URL}?page=${page}&page_size=200`;
    const res = await fetch(url, {
      headers: {
        "x-api-key": apiKey,
        Accept: "application/json",
      },
    });
    if (!res.ok) {
      throw new Error(`Artificial Analysis fetch failed on page ${page}: HTTP ${res.status}`);
    }
    const json = await res.json();
    const batch = Array.isArray(json.data) ? json.data : [];
    all.push(...batch);
    totalPages = Number(json.pagination?.total_pages) || 1;
    if (!json.pagination?.has_more) break;
    page += 1;
  }
  return all;
}

function scoreRank(entry) {
  const iq = entry.iq ?? -1;
  const coding = entry.coding ?? -1;
  const tps = entry.tps ?? -1;
  return iq * 10000 + coding * 100 + (tps > 0 ? 1 : 0);
}

function buildCompactIndex(rawModels) {
  const bySlug = {};

  const upsert = (key, candidate) => {
    if (!key) return;
    const prev = bySlug[key];
    if (!prev || scoreRank(candidate) > scoreRank(prev)) {
      bySlug[key] = candidate;
    }
  };

  for (const item of rawModels) {
    const rawSlug = typeof item.slug === "string" ? item.slug.trim() : "";
    if (!rawSlug) continue;

    const evals = item.evaluations && typeof item.evaluations === "object" ? item.evaluations : {};
    const iq =
      typeof evals.artificial_analysis_intelligence_index === "number"
        ? Math.round(evals.artificial_analysis_intelligence_index * 10) / 10
        : null;
    const coding =
      typeof evals.artificial_analysis_coding_index === "number"
        ? Math.round(evals.artificial_analysis_coding_index * 10) / 10
        : null;
    const agentic =
      typeof evals.artificial_analysis_agentic_index === "number"
        ? Math.round(evals.artificial_analysis_agentic_index * 10) / 10
        : null;
    const rawTps =
      item.performance_v3?.mean_output_tokens_per_second ??
      item.performance?.median_output_tokens_per_second ??
      null;
    const tps =
      typeof rawTps === "number" && Number.isFinite(rawTps) && rawTps > 0
        ? Math.round(rawTps)
        : null;
    const rawCostPerTask =
      item.artificial_analysis_intelligence_index_cost?.cost_per_task?.total_cost ?? null;
    const costPerTask =
      typeof rawCostPerTask === "number" && Number.isFinite(rawCostPerTask) && rawCostPerTask > 0
        ? Math.round(rawCostPerTask * 100) / 100
        : null;

    if (
      iq === null &&
      coding === null &&
      agentic === null &&
      tps === null &&
      costPerTask === null
    ) {
      continue;
    }

    const entry = {
      ...(iq !== null ? { iq } : {}),
      ...(coding !== null ? { coding } : {}),
      ...(agentic !== null ? { agentic } : {}),
      ...(tps !== null ? { tps } : {}),
      ...(costPerTask !== null ? { costPerTask } : {}),
    };

    const norm = normalizeKey(rawSlug);
    upsert(norm, entry);

    const base = stripEffortSuffixes(norm);
    if (base && base !== norm) {
      upsert(base, entry);
    }
  }

  return bySlug;
}

async function main() {
  const force = process.argv.includes("--force");

  let existing = null;
  if (NodeFS.existsSync(PUBLIC_OUT)) {
    try {
      existing = JSON.parse(NodeFS.readFileSync(PUBLIC_OUT, "utf8"));
    } catch {
      existing = null;
    }
  }

  const currentOpenRouterIds = await fetchOpenRouterToolIds();
  if (!force && existing && Array.isArray(existing.knownOpenRouterIds)) {
    const known = new Set(existing.knownOpenRouterIds);
    const added = currentOpenRouterIds.filter((id) => !known.has(id));
    if (added.length === 0) {
      console.log(
        `[sync-aa-scores] No new OpenRouter tool models (${currentOpenRouterIds.length} known). Skipping AA API call.`,
      );
      return;
    }
    console.log(
      `[sync-aa-scores] Detected ${added.length} new OpenRouter model(s): ${added.slice(0, 5).join(", ")}${added.length > 5 ? "…" : ""}. Refreshing AA scores…`,
    );
  }

  const apiKey = readApiKey();
  if (!apiKey) {
    console.error(
      `[sync-aa-scores] Missing API key. Set ARTIFICIAL_ANALYSIS_API_KEY or save it to ${DEFAULT_KEY_FILE}.`,
    );
    process.exitCode = 1;
    return;
  }

  const rawModels = await fetchAllArtificialAnalysisModels(apiKey);
  const bySlug = buildCompactIndex(rawModels);

  const payload = {
    fetchedAt: Date.now(),
    sourceCount: rawModels.length,
    knownOpenRouterIds: currentOpenRouterIds,
    bySlug,
  };

  const serialized = JSON.stringify(payload);
  NodeFS.mkdirSync(NodePath.dirname(PUBLIC_OUT), { recursive: true });
  NodeFS.writeFileSync(PUBLIC_OUT, serialized, "utf8");
  if (NodeFS.existsSync(NodePath.dirname(DIST_OUT))) {
    NodeFS.writeFileSync(DIST_OUT, serialized, "utf8");
  }

  console.log(
    `[sync-aa-scores] Saved ${Object.keys(bySlug).length} indexed AA entries (from ${rawModels.length} raw models) to ${PUBLIC_OUT}.`,
  );
}

main().catch((error) => {
  console.error("[sync-aa-scores] Failed:", error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
