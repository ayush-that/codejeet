import fs from "fs/promises";
import path from "path";
import { parse } from "csv-parse/sync";

type Timeframe = "30_days" | "3_months" | "6_months" | "more_than_6m" | "all";

export interface QuestionWithDetails {
  id: number;
  slug: string;
  title: string;
  difficulty: "Easy" | "Medium" | "Hard";
  Difficulty: "Easy" | "Medium" | "Hard";
  acceptance_rate: number;
  link: string;
  company: string;
  frequency: number;
  timeframe: Timeframe;
  topics: string[];
  "Acceptance %": string;
  "Frequency %": string;
  Topics: string;
  ID: string;
  Title: string;
  URL: string;
  "Is Premium": string;
}

type RawCsvRecord = {
  ID?: string;
  Title?: string;
  URL?: string;
  "Is Premium"?: string;
  "Acceptance %"?: string;
  Difficulty?: string;
  "Frequency %"?: string;
  Topics?: string;
  Timeframe?: string;
};

const VALID_TIMEFRAMES: ReadonlySet<Timeframe> = new Set<Timeframe>([
  "30_days",
  "3_months",
  "6_months",
  "more_than_6m",
  "all",
]);

const normalizeTimeframe = (value?: string): Timeframe => {
  const trimmed = (value || "").trim() as Timeframe;
  return VALID_TIMEFRAMES.has(trimmed) ? trimmed : "all";
};

const DATA_DIR = path.join(process.cwd(), "data", "companies");

let cachedQuestions: QuestionWithDetails[] | null = null;
let cachedCompanies: string[] | null = null;

const normalizeDifficulty = (value?: string): "Easy" | "Medium" | "Hard" => {
  const upperValue = (value || "").toUpperCase();
  if (upperValue === "HARD") return "Hard";
  if (upperValue === "MEDIUM") return "Medium";
  return "Easy";
};

const parsePercentage = (value?: string | number): number => {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (!value) return 0;
  const cleaned = `${value}`.replace(/[^0-9.+-]/g, "");
  const parsed = Number.parseFloat(cleaned);
  return Number.isFinite(parsed) ? parsed : 0;
};

const ensurePercentString = (value: string | number | undefined, numeric: number) => {
  if (value !== undefined && `${value}`.trim() !== "") {
    const stringValue = `${value}`.trim();
    return stringValue.endsWith("%") ? stringValue : `${stringValue}%`;
  }
  return `${numeric.toFixed(1)}%`;
};

const normalizePremium = (value?: string) => {
  if (!value) return "N";
  const upper = value.trim().toUpperCase();
  if (upper === "Y" || upper === "YES" || upper === "TRUE") return "Y";
  return "N";
};

const deriveSlug = (
  url?: string,
  title?: string,
  fallbackId?: string,
  company?: string,
  index?: number
) => {
  if (url) {
    const parts = url.split("/").filter(Boolean);
    if (parts.length > 0) return parts[parts.length - 1];
  }

  if (title) {
    return title
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .replace(/\s+/g, "-")
      .replace(/-+/g, "-");
  }

  return `${company ?? "question"}-${index ?? 0}`;
};

const LEETCODE_HOSTS = ["https://leetcode.com", "http://leetcode.com"];
// Characters that percent-decode/encode identically through new URL().pathname,
// so slicing is byte-for-byte the same result without constructing a URL.
// Dots and percent signs are excluded so dot segments (literal or encoded)
// always fall back to new URL() normalization.
const PLAIN_PATH = /^\/[A-Za-z0-9\-_~/!$&'()*+,;=]*$/;

const fastLeetcodePathname = (trimmed: string): string | null => {
  for (const host of LEETCODE_HOSTS) {
    if (!trimmed.startsWith(host)) continue;
    let rest = trimmed.slice(host.length);
    const cutoff = rest.search(/[?#]/);
    if (cutoff >= 0) rest = rest.slice(0, cutoff);
    if (rest === "") return "/";
    if (PLAIN_PATH.test(rest)) return rest;
    return null;
  }
  return null;
};

const normalizeUrl = (url?: string, slug?: string) => {
  if (url && url.trim() !== "") {
    const trimmed = url.trim();
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
      return fastLeetcodePathname(trimmed) ?? new URL(trimmed).pathname;
    }
    return trimmed.startsWith("/") ? trimmed : `/${trimmed}`;
  }

  return slug ? `/problems/${slug}` : "/";
};

function toQuestionRow(
  record: RawCsvRecord,
  index: number,
  companySlug: string
): QuestionWithDetails {
  const slug = deriveSlug(record.URL, record.Title, record.ID, companySlug, index);
  const id = Number.parseInt(record.ID || "", 10);
  const acceptanceNumeric = parsePercentage(record["Acceptance %"]);
  const frequencyNumeric = parsePercentage(record["Frequency %"]);
  const topicsArray = (record.Topics || "")
    .split(",")
    .map((topic) => topic.trim())
    .filter(Boolean);

  return {
    id: Number.isFinite(id) ? id : index + 1,
    slug,
    title: record.Title || slug,
    difficulty: normalizeDifficulty(record.Difficulty),
    Difficulty: normalizeDifficulty(record.Difficulty),
    acceptance_rate: acceptanceNumeric,
    link: `https://leetcode.com${normalizeUrl(record.URL, slug)}`,
    company: companySlug,
    frequency: frequencyNumeric,
    timeframe: normalizeTimeframe(record.Timeframe),
    topics: topicsArray,
    "Acceptance %": ensurePercentString(record["Acceptance %"], acceptanceNumeric),
    "Frequency %": ensurePercentString(record["Frequency %"], frequencyNumeric),
    Topics: topicsArray.join(", "),
    ID: slug || `${companySlug}-${index + 1}`,
    Title: record.Title || slug,
    URL: normalizeUrl(record.URL, slug),
    "Is Premium": normalizePremium(record["Is Premium"]),
  };
}

export async function loadAllQuestions(companiesDir = DATA_DIR): Promise<{
  questions: QuestionWithDetails[];
  companies: string[];
}> {
  if (companiesDir === DATA_DIR && cachedQuestions && cachedCompanies) {
    return { questions: cachedQuestions, companies: cachedCompanies };
  }

  const files = await fs.readdir(companiesDir);
  const csvFiles = files
    .filter((file) => file.toLowerCase().endsWith(".csv"))
    .sort((a, b) => a.localeCompare(b));

  const questions: QuestionWithDetails[] = [];
  const companies: string[] = [];
  const failures: string[] = [];

  // Read and parse with bounded concurrency; results are consumed in sorted
  // file order below, so output rows stay deterministic.
  const IO_CONCURRENCY = 32;
  const parsed: (
    | { companySlug: string; rows: QuestionWithDetails[] }
    | { file: string; detail: string }
  )[] = new Array(csvFiles.length);
  let cursor = 0;
  async function worker() {
    while (cursor < csvFiles.length) {
      const i = cursor++;
      const file = csvFiles[i];
      const filePath = path.join(companiesDir, file);
      try {
        const content = await fs.readFile(filePath, "utf8");
        const records = parse(content, {
          columns: true,
          skip_empty_lines: true,
          trim: true,
        }) as RawCsvRecord[];
        const companySlug = file.replace(/\.csv$/i, "");
        // Convert immediately so raw CSV objects are GC-eligible once the
        // parse result goes out of scope instead of all 700 files' raw records
        // staying alive until every file is read.
        parsed[i] = {
          companySlug,
          rows: records.map((record, index) => toQuestionRow(record, index, companySlug)),
        };
      } catch (error) {
        parsed[i] = { file, detail: error instanceof Error ? error.message : String(error) };
      }
    }
  }
  await Promise.all(
    Array.from({ length: Math.min(IO_CONCURRENCY, csvFiles.length) }, () => worker())
  );

  for (const result of parsed) {
    if ("detail" in result) {
      console.error(`Failed to load company ${result.file}: ${result.detail}`);
      failures.push(`${result.file}: ${result.detail}`);
      continue;
    }
    companies.push(result.companySlug);
    questions.push(...result.rows);
  }

  if (failures.length > 0) {
    throw new Error(`Failed to load ${failures.length} company file(s): ${failures.join("; ")}`);
  }

  if (companiesDir === DATA_DIR) {
    cachedQuestions = questions;
    cachedCompanies = companies;
  }

  return { questions, companies };
}
