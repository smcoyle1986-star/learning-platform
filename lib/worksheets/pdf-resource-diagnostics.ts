import { readFileSync, statfsSync } from "node:fs";

// Aggregate process/container measurements only; missing platform files are normal.
export function pdfResourceSnapshot() {
  let temporaryFreeBytes: number | null = null;
  let cgroupCurrentBytes: number | null = null;
  let cgroupOom: number | null = null;
  let cgroupOomKill: number | null = null;
  try {
    const stat = statfsSync("/tmp");
    temporaryFreeBytes = stat.bavail * stat.bsize;
  } catch { /* unavailable in this runtime */ }
  try {
    const value = Number(readFileSync("/sys/fs/cgroup/memory.current", "utf8").trim());
    if (Number.isSafeInteger(value) && value >= 0) cgroupCurrentBytes = value;
  } catch { /* unavailable in this runtime */ }
  try {
    const contents = readFileSync("/sys/fs/cgroup/memory.events", "utf8");
    const readCount = (key: string) => {
      const value = new RegExp(`^${key} (\\d+)$`, "m").exec(contents)?.[1];
      const count = value === undefined ? NaN : Number(value);
      return Number.isSafeInteger(count) && count >= 0 ? count : null;
    };
    cgroupOom = readCount("oom");
    cgroupOomKill = readCount("oom_kill");
  } catch { /* unavailable in this runtime */ }
  return { nodeRssBytes: process.memoryUsage().rss, temporaryFreeBytes, cgroupCurrentBytes, cgroupOom, cgroupOomKill };
}
