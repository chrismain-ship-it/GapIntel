import { writeFileSync } from "node:fs";

const contentType = process.argv[2];
const inputPath = process.argv[3];
const cgroupPath = process.env.GAPINTEL_EXTRACTION_CGROUP;
const cgroupDisabled = process.env.GAPINTEL_DISABLE_EXTRACTION_CGROUP === "1";

async function run() {
  if (!contentType || !inputPath || (!cgroupPath && !cgroupDisabled)) {
    throw new Error("Secure extraction input is missing.");
  }

  // Enter the memory-limited cgroup before loading native/WASM parser libraries.
  if (cgroupPath) writeFileSync(`${cgroupPath}/cgroup.procs`, String(process.pid));
  const runtimeUrl = new URL("./plot-extraction-runtime.mjs", import.meta.url).href;
  const runtime = await import(runtimeUrl) as typeof import("./plotExtractionRuntime");
  return runtime.extract(contentType, inputPath);
}

run()
  .then((result) => process.stdout.write(JSON.stringify({ ok: true, result })))
  .catch((error: unknown) => {
    process.stdout.write(JSON.stringify({
      ok: false,
      error: error instanceof Error ? error.message : "Extraction failed.",
    }));
  });