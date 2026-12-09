// Copies the backend code that the backend page shows into the frontend, as it is in one commit.
//
//   npm run snapshot:backend
//
// The backend page (src/backendPage/) shows real backend code beside its pseudocode. It does
// not read the backend's files: it shows this copy, so the page stays as it is when the backend
// changes, and still works where there is no backend at all (the Live Demo). Run this again
// when the page should catch up with the backend. Afterwards `npm test` says which steps of the
// pseudocode no longer find their lines (src/backendPage/code.test.ts), and each step is read
// again against the new code.
//
// The copy is taken from a commit, not from the files on disk, so "See on GitHub" on the page
// can open exactly the lines the page shows. The commit is the latest one that changed
// backend/app; it has to be on GitHub for that link to work.
import { execFileSync } from "node:child_process";
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const FROM = "backend/app";
const TO = "src/backendPage/snapshot";

const git = (...args) => execFileSync("git", args, { cwd: ROOT, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 });

if (git("status", "--porcelain", "--", FROM).trim()) {
  console.error(`${FROM} has changes that are not committed. Commit them first: the page links to a commit on GitHub.`);
  process.exit(1);
}
const [commit, date] = git("log", "-1", "--format=%H %cs", "--", FROM).trim().split(" ");
// Every Python file of the backend's own code: a step of the page can point into any of them
// (src/backendPage/boxes.ts), and the page's tests check its numbers against them.
const FILES = git("ls-tree", "--name-only", `${commit}:${FROM}`).split("\n").filter((f) => f.endsWith(".py") && f !== "__init__.py");

rmSync(join(ROOT, TO, "app"), { recursive: true, force: true });
mkdirSync(join(ROOT, TO, "app"), { recursive: true });
for (const file of FILES) writeFileSync(join(ROOT, TO, "app", file), git("show", `${commit}:${FROM}/${file}`));
writeFileSync(
  join(ROOT, TO, "manifest.json"),
  JSON.stringify({ repo: "JarvisTseCA/personal-health-agent", commit, date, files: FILES.map((f) => `app/${f}`) }, null, 2) + "\n",
);

console.log(`Copied ${readdirSync(join(ROOT, TO, "app")).length} files of ${FROM} as of ${commit.slice(0, 7)} (${date}) to ${TO}.`);
if (!git("branch", "-r", "--contains", commit).trim()) {
  console.warn("This commit is not on GitHub yet. Until it is pushed, \"See on GitHub\" on the page leads nowhere.");
}
