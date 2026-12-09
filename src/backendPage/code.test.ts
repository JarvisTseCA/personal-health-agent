/**
 * The real code beside the pseudocode: the copy of the backend the page shows (snapshot/),
 * and how a step finds its lines in it.
 *
 * Nothing here reads the backend's own files, so a change in the backend never fails these.
 * They fail when the copy is renewed (`npm run snapshot:backend`) and a step no longer finds
 * its lines, or a number the pseudocode gives is no longer the one in the code: each such
 * step is then read again against the new code.
 */
import { describe, expect, it } from "vitest";
import { BOXES, boxOf } from "./boxes";
import { codeFor, linesOf, mainLit, SNAPSHOT, type CodeRef } from "./code";

const fn = (file: string, name: string): CodeRef => ({ file, show: [{ fn: name }], lit: [] });
const numbers = (ref: CodeRef) => codeFor(ref).rows.map((r) => r.n);
/** Every line of pseudocode of a box, as one text. */
const pseudocode = (id: Parameters<typeof boxOf>[0]) => boxOf(id).steps.flatMap((s) => [s.title, ...s.lines]).join("\n");
/** Whether a file of the copy has this line (leading spaces aside). */
const has = (file: string, line: string) => linesOf(file).some((l) => l.trim().startsWith(line));

describe("the copy of the backend's code", () => {
  it("says which commit it was taken from, and holds every file it lists", () => {
    expect(SNAPSHOT.repo).toBe("JarvisTseCA/personal-health-agent");
    expect(SNAPSHOT.commit).toMatch(/^[0-9a-f]{40}$/);
    expect(SNAPSHOT.date).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    expect(SNAPSHOT.files.length).toBeGreaterThan(0);
    for (const file of SNAPSHOT.files) expect(linesOf(file).length, file).toBeGreaterThan(0);
  });

  it("a file that isn't in it is an error that says so", () => {
    expect(() => linesOf("app/nowhere.py")).toThrow(/not in the copy/);
  });
});

describe("finding a step's code", () => {
  it("a function is shown whole: from the lines that start with @ above it to its last line", () => {
    const shown = codeFor(fn("app/main.py", "suggest_from_memory"));
    expect([shown.from, shown.to]).toEqual([385, 415]);
    expect(shown.rows[0].text).toBe('@app.post("/api/suggest/memory", response_model=MemorySuggestResponse)');
    expect(shown.rows.at(-1)!.text).toBe("    return MemorySuggestResponse(**result, today=numbers)");
  });

  it("a signature can run over several lines", () => {
    const candidates = codeFor(fn("app/activities.py", "candidates"));
    expect([candidates.from, candidates.to]).toEqual([273, 338]);
    const checked = codeFor(fn("app/main.py", "_checked"));
    expect([checked.from, checked.to]).toEqual([447, 500]);
  });

  it("a long opening comment is folded into one line; the other lines keep their numbers and their text", () => {
    const shown = codeFor(fn("app/main.py", "suggest_from_memory"));
    expect(shown.rows.slice(1, 4).map((r) => [r.n, r.text])).toEqual([
      [386, "def suggest_from_memory(req: MemorySuggestRequest) -> MemorySuggestResponse:"],
      [387, '    """…"""'],
      [395, "    today = _day(req.date)"],
    ]);
    // A comment of one line stays as it is.
    expect(codeFor(fn("app/db.py", "session")).rows.map((r) => r.text)).toContain('    """A connection that commits on success and is always closed."""');
    // Every line that isn't the fold is the file's own line at that number.
    for (const box of BOXES) {
      for (const step of box.steps) {
        const lines = linesOf(step.code.file);
        for (const row of codeFor(step.code).rows) {
          if (!row.text.endsWith('"""…"""')) expect(row.text, `${step.code.file}:${row.n}`).toBe(lines[row.n - 1]);
        }
      }
    }
  });

  it("a stretch between two lines is shown, and one line alone", () => {
    expect(numbers({ file: "app/chat_gate.py", show: [{ from: "# A yes at least this likely", to: "EARLIER_MESSAGES = 2" }], lit: [] }))
      .toEqual([36, 37, 38, 39, 40, 41, 42, 43, 44, 45]);
    expect(numbers({ file: "app/google_health.py", show: [{ from: "PAGE_SIZE = " }], lit: [] })).toEqual([30]);
  });

  it("several stretches are shown in the order given, each marked where lines were left out", () => {
    const shown = codeFor({ file: "app/db.py", show: [{ from: "DEFAULT_PATH = " }, { fn: "db_path" }, { fn: "session" }], lit: [] });
    expect(shown.rows.map((r) => r.n)).toEqual([22, 67, 68, 85, 86, 87, 88, 89, 90, 91, 92, 93]);
    expect(shown.rows.filter((r) => r.apart).map((r) => r.n)).toEqual([67, 85]);
    expect([shown.from, shown.to]).toEqual([22, 93]);
  });

  it("lights up one line, or from one line to another", () => {
    const shown = codeFor({
      file: "app/calculator.py", show: [{ from: "MODERATE_MET = 3.0" }, { fn: "met_hours" }, { fn: "credit" }],
      lit: ["MODERATE_MET = 3.0", ["def credit", "else 0.0"]],
    });
    expect(shown.rows.filter((r) => r.lit).map((r) => r.n)).toEqual([24, 35, 36, 37]);
  });

  it("scrolls to the longest lit stretch: the lines that do the work, not a constant lit above them", () => {
    const step = (box: Parameters<typeof boxOf>[0], n: number) => codeFor(boxOf(box).steps[n - 1].code);
    const at = (shown: ReturnType<typeof codeFor>) => shown.rows[mainLit(shown.rows)];
    // Daily suggestion's step 3 lights two constants at the top, then the rules in the function.
    expect(at(step("daily", 3)).text.trim()).toBe('categories = mem["preferences"]["categories"]');
    // Its step 5 lights the check for no candidates, then the three calls.
    expect(at(step("daily", 5)).text.trim()).toMatch(/^# Call 1: which heading/);
    // One stretch: its first line. Two as long: the first of them.
    expect(at(step("daily", 1)).n).toBe(397);
    const rows = [true, false, true, true, false, true, true].map((lit, i) => ({ n: i + 1, text: "", lit, apart: false }));
    expect(mainLit(rows)).toBe(2);
    expect(mainLit(rows.map((r) => ({ ...r, lit: false })))).toBe(0);
  });

  it("what can't be found is an error that says what was looked for", () => {
    expect(() => codeFor(fn("app/main.py", "no_such_function"))).toThrow("app/main.py has no function no_such_function");
    expect(() => codeFor({ file: "app/main.py", show: [{ from: "NO_SUCH = " }], lit: [] })).toThrow(/no line that starts with: NO_SUCH = /);
    expect(() => codeFor({ file: "app/db.py", show: [{ fn: "session" }], lit: ["not in there"] })).toThrow(/nothing shown has: not in there/);
  });

  it("links to the same lines of the same commit on GitHub", () => {
    const shown = codeFor(fn("app/calculator.py", "today_numbers"));
    expect(shown.url).toBe(`https://github.com/JarvisTseCA/personal-health-agent/blob/${SNAPSHOT.commit}/backend/app/calculator.py#L144-L161`);
    expect(shown.url).not.toContain("/blob/main/");
  });
});

describe("every step of every box", () => {
  it("finds its code in the copy, with lines to light up", () => {
    for (const box of BOXES) {
      for (const step of box.steps) {
        const shown = codeFor(step.code);
        expect(SNAPSHOT.files, step.title).toContain(step.code.file);
        expect(shown.rows.some((r) => r.lit), `${box.name}: ${step.title}`).toBe(true);
        // In the order of the file, no line twice.
        const ns = shown.rows.map((r) => r.n);
        expect(ns, `${box.name}: ${step.title}`).toEqual([...new Set(ns)].sort((a, b) => a - b));
      }
    }
  });

  it("the steps of Daily suggestion show the code that does each of them", () => {
    const where = boxOf("daily").steps.map((s) => { const c = codeFor(s.code); return `${c.file} ${c.from}–${c.to}`; });
    expect(where).toEqual([
      "app/main.py 385–415",            // suggest_from_memory
      "app/calculator.py 112–161",      // daily_targets, today_numbers
      "app/memory_suggest.py 41–127",   // the two constants, build_request
      "app/activities.py 126–338",      // PLACE_WHERE, candidates
      "app/main.py 262–382",            // suggest_from_table
      "app/calculator.py 24–37",        // MODERATE_MET, met_hours, credit
    ]);
  });

  it("Fitbit sync's last step, the one the frontend does, shows the backend storing the workout", () => {
    const step = boxOf("fitbitsync").steps.at(-1)!;
    const lit = codeFor(step.code).rows.filter((r) => r.lit);
    expect(step.code.file).toBe("app/memory.py");
    expect(lit[0].text.trim()).toBe('for i, entry in enumerate(_list(part.get("workouts"), "daily.workouts")):');
    expect(lit.some((r) => r.text.includes('_upsert(conn, "memory_daily_workouts"'))).toBe(true);
  });
});

describe("the numbers in the pseudocode are the code's", () => {
  it("Daily suggestion", () => {
    const text = pseudocode("daily");
    expect(has("app/memory_suggest.py", "HURTS_BELOW_MET = 3.5")).toBe(true);
    expect(text).toContain("only under 3.5 MET");
    expect(has("app/main.py", "VIGOROUS_MET = 6.0")).toBe(true);
    expect(text).toContain("vigorous (6 MET or more)");
    expect(has("app/suggest.py", "HEADINGS_TO_ASK = 5")).toBe(true);
    expect(text).toContain("keep Jev's top 5");
    expect(has("app/suggest.py", "EXPLORE_CHANCE = 0.2")).toBe(true);
    expect(text).toContain("about 1 check-in in 5");
    expect(has("app/suggest.py", "BALANCE_MIN = 3")).toBe(true);
    expect(has("app/suggest.py", "BALANCE_SHARE = 0.75")).toBe(true);
    expect(text).toContain("3+ of this week's workouts in one category");
    expect(text).toContain("3 in 4 of them");
    expect(has("app/memory_suggest.py", "DURATIONS = [10, 15, 20, 25, 30, 40, 45, 60]")).toBe(true);
    expect(text).toContain("10 15 20 25 30 40 45 60 min");
    expect(has("app/suggest.py", "PICKS = 5")).toBe(true);
    expect(text).toContain("1 suggestion + up to 4 backups");
    expect(has("app/calculator.py", "MODERATE_MET = 3.0")).toBe(true);
    expect(text).toContain("under 3 MET counts 0");
    // The table is cut at 3 MET too: the request's min_met, which this route never changes.
    expect(has("app/schemas.py", "min_met: Optional[float] = 3.0")).toBe(true);
    expect(linesOf("app/memory_suggest.py").some((l) => l.includes("min_met"))).toBe(false);
    expect(text).toContain("are 3 MET or more");
    // The reasons that rule out the one activity, as the code lists them.
    expect(has("app/memory_suggest.py", 'RULES_OUT_THE_ACTIVITY = ("not-mood", "recent", "no-access", "other")')).toBe(true);
  });

  it("Chat", () => {
    const text = pseudocode("chat");
    expect(has("app/chat_gate.py", "URGENT_AT = 0.5")).toBe(true);
    expect(has("app/chat_gate.py", "MEDICAL_ADVICE_AT = 0.7")).toBe(true);
    expect(has("app/chat_gate.py", "ON_TOPIC_BELOW = 0.3")).toBe(true);
    expect(has("app/chat_gate.py", "EARLIER_MESSAGES = 2")).toBe(true);
    for (const said of ["yes ≥ 0.5", "yes ≥ 0.7", "yes < 0.3", "the message and the 2 before it"]) expect(text).toContain(said);
    expect(has("app/chat_settings.py", "READ_AT = 0.6")).toBe(true);
    expect(text).toContain("at least 0.6 sure");
    // Eleven questions: two, and one for each of the nine categories.
    const settings = linesOf("app/chat_settings.py");
    const from = settings.findIndex((l) => l.startsWith("CATEGORIES: Dict[str, str] = {"));
    const to = settings.findIndex((l, i) => i > from && l === "}");
    expect(settings.slice(from + 1, to).filter((l) => /^    "[A-Z][A-Za-z ]+": /.test(l))).toHaveLength(9);
    expect(has("app/chat_settings.py", '"avoid_vigorous": _choice(')).toBe(true);
    expect(has("app/chat_settings.py", '"change_goal": _choice(')).toBe(true);
    expect(text).toContain("11 more questions");
    expect(text).toContain("each of the 9 categories");
    expect(has("app/chat_data.py", 'CHARTS = ("this_week", "past_weeks", "vo2_max", "workouts")')).toBe(true);
    expect(text).toContain("this week · past weeks · VO2 max · workouts");
    expect(has("app/chat_data.py", "PAST_WEEKS = 4")).toBe(true);
    expect(text).toContain("the last 4 weeks");
    expect(has("app/chat_data.py", "WORKOUT_DAYS = 14")).toBe(true);
    expect(text).toContain("the last 14 days");
    expect(has("app/chat_show.py", "SHOWN_EARLIER = 3")).toBe(true);
    expect(text).toContain("the last 3 charts");
  });

  it("Save user data and Database", () => {
    expect(has("app/memory.py", 'GROUPS = ("who", "preferences", "goals", "daily", "health", "chat", "other")')).toBe(true);
    expect(pseudocode("mem")).toContain("who · preferences · goals · daily ·\n         health · chat · other");
    const memory = linesOf("app/memory.py");
    expect(memory.filter((l) => l.startsWith("CREATE TABLE IF NOT EXISTS memory_"))).toHaveLength(13);
    expect(pseudocode("db")).toContain("Memory's 13 tables");
    const table = codeFor(boxOf("db").steps[1].code).rows.map((r) => r.text);
    expect(table.filter((l) => /^    [a-z_]+ +(TEXT|REAL|INTEGER)/.test(l))).toHaveLength(11);
    expect(pseudocode("db")).toContain("11 columns");
    expect(has("app/db.py", 'DEFAULT_PATH = Path(__file__).resolve().parent.parent / "data" / "pha.db"')).toBe(true);
  });

  it("only the suggestion routes keep what Jev was asked", () => {
    // The pseudocode says the log holds each Daily suggestion's questions: Chat's calls to Jev write none.
    const main = linesOf("app/main.py");
    const logged = main.map((l, i) => (l.includes("db.log_suggestion(") ? i : -1)).filter((i) => i >= 0);
    const chat = main.findIndex((l) => l.startsWith("def _checked("));
    expect(logged.length).toBeGreaterThan(0);
    expect(logged.every((i) => i < chat)).toBe(true);
    expect(pseudocode("db")).toContain("suggestion_log: each Daily suggestion's questions");
  });

  it("Fitbit sync, Fitbit, Jev and ChatGPT", () => {
    expect(has("app/google_health.py", "EXPIRY_MARGIN_S = 60")).toBe(true);
    expect(pseudocode("fitbitsync")).toContain("60 seconds");
    expect(has("app/google_health.py", "PAGE_SIZE = 25")).toBe(true);
    expect(pseudocode("fitbitsync")).toContain("25 data points a page");
    expect(has("app/fitbit_data.py", 'ZONES = ("light", "moderate", "vigorous", "peak")')).toBe(true);
    expect(pseudocode("fitbitsync")).toContain("light, moderate, vigorous, peak");
    expect(has("app/google_health.py", "TIMEOUT_S = 20.0")).toBe(true);
    expect(pseudocode("fitbit")).toContain("no answer in 20 seconds");
    expect(has("app/jev.py", "JEV_TIMEOUT_S = 20.0")).toBe(true);
    expect(pseudocode("jev")).toContain("20 seconds at most");
    expect(has("app/chat_writer.py", 'DEFAULT_MODEL = "gpt-6-luna"')).toBe(true);
    expect(pseudocode("gpt")).toContain("model = gpt-6-luna");
  });
});
