import { readFile } from "node:fs/promises";
import { join } from "node:path";

const docPath = join(process.cwd(), "docs", "CONNECTOR_INGESTION_RUN.md");
const doc = await readFile(docPath, "utf8");
const match = doc.match(/```txt\n([\s\S]*?)\n```/);

if (!match) {
  throw new Error("Reusable prompt block not found.");
}

const now = new Date();
const header = [
  "# Skippy Connector Ingestion Prompt",
  "",
  `Generated: ${now.toISOString()}`,
  "",
  "Paste the prompt below into Codex, Claude Code, or another assistant harness that has Skippy MCP plus source connectors enabled.",
  "",
  "---",
  "",
].join("\n");

console.log(`${header}${match[1]}`);
