import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";
import { ConvexHttpClient } from "convex/browser";
import { api } from "../convex/_generated/api.js";

const root = join(process.cwd(), "writing-samples");
if (!process.env.NEXT_PUBLIC_CONVEX_URL) throw new Error("NEXT_PUBLIC_CONVEX_URL is required.");
const client = new ConvexHttpClient(process.env.NEXT_PUBLIC_CONVEX_URL);

async function markdownFiles(directory) {
  const entries = await readdir(directory, { withFileTypes: true }).catch(() => []);
  const nested = await Promise.all(entries.map(async (entry) => {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) return await markdownFiles(path);
    return entry.isFile() && entry.name.endsWith(".md") && entry.name !== "README.md" ? [path] : [];
  }));
  return nested.flat();
}

function profile(samples) {
  const bodies = samples.map((sample) => sample.body.trim()).filter(Boolean);
  const wordCounts = bodies.map((body) => body.split(/\s+/).length);
  const averageWords = wordCounts.length
    ? Math.round(wordCounts.reduce((total, count) => total + count, 0) / wordCounts.length)
    : 0;
  const firstLines = bodies.map((body) => body.split("\n").find((line) => line.trim())?.trim()).filter(Boolean);
  const lastLines = bodies.map((body) => body.split("\n").map((line) => line.trim()).filter(Boolean).at(-1)).filter(Boolean);
  return {
    sampleCount: bodies.length,
    greetingStyle: firstLines.slice(0, 3).join(" | ") || undefined,
    typicalLength: averageWords ? `About ${averageWords} words` : undefined,
    tone: "Infer from saved writing samples when drafting.",
    signOffStyle: lastLines.slice(0, 3).join(" | ") || undefined,
    notes: "Generated locally from Markdown samples. Refine through explicit feedback over time.",
  };
}

for (const mode of ["professional", "personal"]) {
  const files = await markdownFiles(join(root, mode));
  const samples = await Promise.all(files.map(async (path) => ({
    path: relative(root, path),
    body: await readFile(path, "utf8"),
  })));
  for (const sample of samples) {
    await client.mutation(api.voiceProfiles.importSample, { mode, ...sample });
  }
  await client.mutation(api.voiceProfiles.upsert, { mode, ...profile(samples) });
  console.log(`${mode}: imported ${samples.length} Markdown sample(s)`);
}
