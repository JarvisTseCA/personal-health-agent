/**
 * What the backend page says about each box of the diagram: a sentence or two, the demo
 * flows that use it, and how it works, in steps.
 *
 * The steps are pseudocode, written from the backend's code: every rule and number in them
 * is one the code has. Each step names the code that does it (code.ts says how), in the copy
 * of the backend this page shows (snapshot/). When that copy is renewed, read each step
 * again against the new code.
 */
import type { CodeRef } from "./code";
import type { DiagramIcon } from "./Diagram";

export type BoxId = "fitbitsync" | "daily" | "chat" | "mem" | "fitbit" | "jev" | "gpt" | "db";

/** One step of how a box works: what it is about, its lines of pseudocode, and the backend code that does it. */
export interface Step {
  /** Shown as a comment with the step's number in front: "# 1 save the check-in" */
  title: string;
  lines: string[];
  /** The real code of this step: what the page shows of it, and which of its lines it lights up */
  code: CodeRef;
}

export interface Box {
  id: BoxId;
  name: string;
  /** Its icon on the diagram */
  icon: DiagramIcon;
  /** What it does, in a sentence or two */
  blurb: string;
  /** The app's tabs whose demo flows use it */
  usedIn: string;
  /** Its card also shows "One workout's journey" (journey.ts): the boxes a workout passes on its way from the watch */
  journey?: true;
  /** Its card also shows "One user's Memory" (memoryExample.ts): an example of what Memory keeps */
  memory?: true;
  /** The first line of the pseudocode, written like the start of a function */
  head: string;
  steps: Step[];
}

/** The boxes in the order the diagram shows them: the backend's own four, then what they use. */
export const BOXES: Box[] = [
  {
    id: "fitbitsync",
    name: "Fitbit sync",
    icon: "sync",
    blurb: "Brings the user's workouts and heart rate into Memory. In the demo the Fitbit data is simulated unless a real Fitbit is connected.",
    usedIn: "Today",
    journey: true,
    head: "sync_fitbit(user, since):",
    steps: [
      {
        title: "is this user connected?",
        lines: [
          "tokens = this user's Fitbit tokens, kept in the",
          "         backend's database",
          "none → error 401 \"Fitbit isn't connected\"",
          "Google says the access is gone (401) → forget the",
          "  tokens; the user has to connect again",
        ],
        code: {
          file: "app/main.py",
          show: [{ fn: "fitbit_sync" }],
          lit: [
            ["tokens = db.load_fitbit_tokens(user_id)", "raise HTTPException(401"],
            ["except gh.GoogleHealthError as e:", "raise HTTPException(e.status"],
          ],
        },
      },
      {
        title: "keep the access token fresh",
        lines: [
          "still good 60 seconds from now → use it as it is",
          "otherwise → a new one from Google, with the",
          "            refresh token, and save it",
          "no refresh token → error 401, connect again",
        ],
        code: {
          file: "app/google_health.py",
          show: [{ from: "# Refresh a little early", to: "EXPIRY_MARGIN_S" }, { fn: "fresh_tokens" }],
          lit: [
            "EXPIRY_MARGIN_S = 60",
            ["if tokens[\"expires_at\"] - EXPIRY_MARGIN_S", "return _tokens(res, tokens[\"refresh_token\"])"],
          ],
        },
      },
      {
        title: "ask Google for everything since that day",
        lines: [
          "exercise sessions that started on or after since",
          "VO2 max readings taken on or after since",
          "  (since is a date on the user's own clock)",
          "25 data points a page; keep asking while Google",
          "  gives a next-page token",
        ],
        code: {
          file: "app/google_health.py",
          show: [{ from: "PAGE_SIZE = " }, { fn: "list_points" }, { fn: "fetch_data" }],
          lit: [
            "PAGE_SIZE = 25",
            ["while True:", "return points"],
            ["day = since.isoformat()", "return {\"workouts\""],
          ],
        },
      },
      {
        title: "reshape each workout",
        lines: [
          "start      = UTC time + the user's UTC offset",
          "             → their own clock time, no zone",
          "minutes    = active time in seconds ÷ 60, rounded",
          "             (pauses left out when Google says)",
          "heart rate = the average, as a whole number",
          "zone_min   = minutes in each heart-rate zone:",
          "             light, moderate, vigorous, peak",
          "return the workouts and the VO2 max readings",
        ],
        code: {
          file: "app/fitbit_data.py",
          show: [{ fn: "local_time" }, { fn: "parse_workout" }],
          lit: [
            ["t = _utc(timestamp)", "return t.replace"],
            ["ex = point[\"exercise\"]", "\"zone_min\""],
          ],
        },
      },
      {
        title: "the frontend names the activity and saves it",
        lines: [
          "(this step runs in the frontend, not the backend)",
          "most of the time in the vigorous or peak zone",
          "  → \"very active\"; otherwise \"fairly active\"",
          "exercise type + that band → which activity it is,",
          "  and its MET",
          "  e.g. WALKING, fairly active → Walking, 3.8 MET",
          "then it sends the workout to Memory, which stores",
          "  one row: source = fitbit; today's newest workout",
          "  stays unconfirmed until the user confirms it",
        ],
        code: {
          file: "app/memory.py",
          show: [{ fn: "_save_daily" }],
          lit: [
            ["_list(part.get(\"workouts\"), \"daily.workouts\")", "})"],
          ],
        },
      },
    ],
  },
  {
    id: "daily",
    name: "Daily suggestion",
    icon: "target",
    blurb: "Picks today's workout and four backups. The code works out the numbers and narrows the activity table; Jev only chooses, in three calls: which kind of activity, which activity, and how long.",
    usedIn: "Today",
    head: "suggest_today(check_in):",
    steps: [
      {
        title: "save the check-in",
        lines: ["save minutes, place, energy, mood in Memory"],
        code: {
          file: "app/main.py",
          show: [{ fn: "suggest_from_memory" }],
          lit: [
            ["memory.save(req.user_id", "]}})"],
          ],
        },
      },
      {
        title: "the code works out today's numbers from Memory",
        lines: [
          "goal, plan, workouts = read Memory",
          "done = MET-hours earned on each day this week",
          "target_today = goal left at the start of today",
          "               × today's planned minutes",
          "               ÷ minutes planned today and after",
          "               (never above what today can hold)",
          "still_needed = target_today − done today",
        ],
        code: {
          file: "app/calculator.py",
          show: [{ fn: "daily_targets" }, { fn: "today_numbers" }],
          lit: [
            ["# Past days and today", "targets[d] = split_within"],
            ["done = done_by_day(workouts, today)", "\"needed_met_hours\""],
          ],
        },
      },
      {
        title: "the code collects what's ruled out today",
        lines: [
          "leave out:",
          "  categories the user marked 👎",
          "  turned down today, by the reason given:",
          "    \"Did this recently\" → its whole category",
          "    \"Not in the mood for this\", \"Other\"",
          "                        → that activity",
          "    \"Too tired\"         → only lighter than it",
          "    \"Something hurts\"   → only under 3.5 MET",
          "    \"Weather\"           → indoors only",
          "  \"Can't access it\" at this place, on any day",
          "                        → that activity",
          "  vigorous (6 MET or more), if they avoid it",
        ],
        code: {
          file: "app/memory_suggest.py",
          show: [{ from: "HURTS_BELOW_MET", to: "RULES_OUT_THE_ACTIVITY" }, { fn: "build_request" }],
          lit: [
            ["HURTS_BELOW_MET = 3.5", "RULES_OUT_THE_ACTIVITY"],
            ["categories = mem[\"preferences\"][\"categories\"]", "below_met = min(ceilings) if ceilings else None"],
            "limits=Limits(",
          ],
        },
      },
      {
        title: "the code narrows the activity table",
        lines: [
          "candidates = rows of the activity table that",
          "  are marked as exercise to recommend",
          "  can be done at today's place:",
          "    indoors, private space → at home",
          "    indoors, around others → gym or at home",
          "    outside                → outside",
          "  need no partner",
          "  are 3 MET or more (lighter ones aren't offered)",
          "  minus everything left out in step 3",
          "\"Can't access it\" also drops every row that",
          "  starts with the same word (all \"Swimming, …\")",
        ],
        code: {
          file: "app/activities.py",
          show: [{ from: "PLACE_WHERE = {", to: "}" }, { fn: "candidates" }],
          lit: [
            ["\"indoors_private\": \"at_home = 1\"", "\"outside\": \"loc_outside = 1\""],
            ["fits = PLACE_WHERE.get(place)", "return [r for r in rows"],
          ],
        },
      },
      {
        title: "Jev chooses, in three calls",
        lines: [
          "no candidate → no suggestion from the table",
          "call 1: which kind of activity?",
          "  one option per category that has a candidate",
          "  keep Jev's top 5",
          "  about 1 check-in in 5: the best category the",
          "    user hasn't rated, picked or done is 2nd",
          "call 2: which activity, in each category?",
          "  one pick per category, Jev's favorite first,",
          "    never the same activity twice",
          "  3+ of this week's workouts in one category,",
          "    and 3 in 4 of them → another category leads",
          "call 3: how long, for each pick?",
          "  options: 10 15 20 25 30 40 45 60 min, up to",
          "    the time the user has",
          "only one category fits → call 1 is skipped",
        ],
        code: {
          file: "app/main.py",
          show: [{ fn: "suggest_from_table" }],
          lit: [
            ["if not rows or not req.durations:", "raise HTTPException(422"],
            ["# Call 1: which heading", "picks = assemble_table("],
          ],
        },
      },
      {
        title: "the code works out each pick's MET-hours",
        lines: [
          "each pick: MET-hours = MET × minutes ÷ 60",
          "           (under 3 MET counts 0; none is offered)",
          "return 1 suggestion + up to 4 backups,",
          "       and today's numbers from step 2",
        ],
        code: {
          file: "app/calculator.py",
          show: [{ from: "MODERATE_MET = 3.0" }, { fn: "met_hours" }, { fn: "credit" }],
          lit: [
            "MODERATE_MET = 3.0",
            "return met * minutes / 60",
            "return met_hours(met, minutes) if met >= MODERATE_MET else 0.0",
          ],
        },
      },
    ],
  },
  {
    id: "chat",
    name: "Chat",
    icon: "chat",
    blurb: "Checks each message first: urgent words get a fixed safety reply, some questions a fixed answer. The rest go to ChatGPT.",
    usedIn: "Chat",
    head: "answer(message):",
    steps: [
      {
        title: "urgent words stop the message",
        lines: [
          "keywords = a list the team keeps in a CSV file",
          "stop when the message has",
          "  a phrase from the list, as whole words",
          "    (\"can't breathe\"), or",
          "  a pair of words in the same sentence",
          "    (\"chest\" + \"pain\")",
          "→ the fixed \"urgent\" reply; no model is asked",
        ],
        code: {
          file: "app/chat_rules.py",
          show: [{ fn: "check" }],
          lit: [
            ["sentences = _sentences(message)", "return None"],
          ],
        },
      },
      {
        title: "Jev answers three yes/no questions",
        lines: [
          "Jev reads the message and the 2 before it",
          "1 does the user need urgent help?",
          "    yes ≥ 0.5 → the fixed \"urgent\" reply",
          "2 asking for a clinician's medical advice?",
          "    yes ≥ 0.7 → the fixed \"medical advice\" reply",
          "3 about exercise, fitness, health, or this app?",
          "    yes < 0.3 → the fixed \"off topic\" reply",
          "checked in this order; the first that applies wins",
        ],
        code: {
          file: "app/chat_gate.py",
          show: [{ from: "# A yes at least this likely", to: "EARLIER_MESSAGES = 2" }, { fn: "decide" }],
          lit: [
            ["URGENT_AT = 0.5", "MEDICAL_ADVICE_AT = 0.7"],
            "ON_TOPIC_BELOW = 0.3",
            "EARLIER_MESSAGES = 2",
            ["p = {name: _noul(answers, name)", "return Decision(reply, p)"],
          ],
        },
      },
      {
        title: "a setting change is confirmed first",
        lines: [
          "in the same Jev request, 11 more questions:",
          "  avoid vigorous exercise? change the weekly goal?",
          "  like or dislike each of the 9 categories?",
          "an answer counts when Jev is at least 0.6 sure",
          "a change Memory already has is left out",
          "anything left → a fixed sentence lists the changes",
          "  ChatGPT isn't asked; the backend saves nothing:",
          "  the app saves once the user says yes",
        ],
        code: {
          file: "app/main.py",
          show: [{ fn: "_settings_reply" }],
          lit: [
            ["asked = chat_settings.read(answers)", "return _said_by_code(text, \"settings\""],
          ],
        },
      },
      {
        title: "the code reads the user from Memory",
        lines: [
          "numbers = the same numbers the screens show:",
          "          today, this week, streak, trophies,",
          "          the last 4 weeks, VO2 max",
          "also: likes and dislikes, equipment,",
          "      today's check-in, what they declined today,",
          "      each workout of the last 14 days,",
          "      the last 3 charts shown in this chat,",
          "      the clinician's feedback (sent by the app)",
        ],
        code: {
          file: "app/main.py",
          show: [{ fn: "chat_from_memory" }],
          lit: [
            ["shown = chat_data.read(req.user_id, today)", "data = memory_chat.user_data("],
          ],
        },
      },
      {
        title: "ChatGPT writes, and picks what to show",
        lines: [
          "system prompt = the Chat brief (a text file)",
          "              + the three fixed replies",
          "              + what it can show",
          "              + the user's data (step 4), as JSON",
          "one call: ChatGPT writes the text and picks",
          "  one of four charts, or none:",
          "  this week · past weeks · VO2 max · workouts",
          "no key for ChatGPT → a placeholder reply",
        ],
        code: {
          file: "app/main.py",
          show: [{ fn: "chat_from_memory" }],
          lit: [
            ["system = chat_prompt.build_system(", "return _written_and_shown("],
          ],
        },
      },
      {
        title: "the code checks the reply before it is shown",
        lines: [
          "the reply starts with two lines the user never",
          "  sees: what to show, and the day they asked about",
          "that day has no workout in Memory",
          "  → a fixed sentence instead: an offer to sync",
          "    Fitbit, or that there is no data",
          "a chart → its numbers are worked out by the code",
          "the text goes to the app piece by piece",
        ],
        code: {
          file: "app/main.py",
          show: [{ fn: "_written_and_shown" }],
          lit: [
            ["parsed = chat_show.split(read)", "break"],
            ["if choice.day and not chat_data.has_workouts_on", "head = json.dumps(attached"],
            "yield head + first",
            "yield piece",
          ],
        },
      },
    ],
  },
  {
    id: "mem",
    name: "Save user data",
    icon: "box",
    blurb: "Remembers each user: profile, goal and weekly plan, workouts. Works out every number on the screens: MET-hours, streak, goal.",
    usedIn: "Today, Progress, Chat",
    memory: true,
    head: "memory(user):",
    steps: [
      {
        title: "save: seven groups, all or nothing",
        lines: [
          "groups = who · preferences · goals · daily ·",
          "         health · chat · other",
          "a group that isn't one of these → an error",
          "one transaction: a mistake anywhere undoes",
          "  the whole save",
        ],
        code: {
          file: "app/memory.py",
          show: [{ from: "GROUPS = (" }, { fn: "save" }],
          lit: [
            "GROUPS = (",
            ["unknown = sorted(set(memory) - set(GROUPS))", "_SAVE[group](conn, user_id, memory[group])"],
          ],
        },
      },
      {
        title: "save: a workout is checked, then stored once",
        lines: [
          "needs: date, activity_name, met, duration_min",
          "a field Memory doesn't know → an error",
          "met and duration_min must be above 0",
          "source = manual or fitbit (manual when not said)",
          "confirmed = yes, unless it says no",
          "same user and id again → that row is updated",
          "no id → a new one is made",
        ],
        code: {
          file: "app/memory.py",
          show: [{ fn: "_save_daily" }],
          lit: [
            ["_list(part.get(\"workouts\"), \"daily.workouts\")", "})"],
          ],
        },
      },
      {
        title: "read: only the groups asked for",
        lines: [
          "read(user, groups) → those groups, in the shape",
          "                     they were saved in",
          "a user nobody saved → the same shape, empty",
        ],
        code: {
          file: "app/memory.py",
          show: [{ fn: "read" }],
          lit: [
            ["wanted = GROUPS if groups is None", "return {group: _READ[group]"],
          ],
        },
      },
      {
        title: "the code works out every number on the screens",
        lines: [
          "from goals, daily and health in Memory:",
          "  today: target, done, still needed, reached?",
          "  this week: done, left, each day's target, trophy",
          "  streak, trophies, past weeks, months",
          "  VO2 max: the latest, the change since the first",
          "today's numbers come from the same calculator as",
          "  Daily suggestion's step 2, so they always agree",
        ],
        code: {
          file: "app/memory_numbers.py",
          show: [{ fn: "for_user" }],
          lit: [
            ["mem = memory.read(user_id, [\"goals\", \"daily\", \"health\"])", "return numbers"],
          ],
        },
      },
    ],
  },
  {
    id: "fitbit",
    name: "Fitbit",
    icon: "watch",
    blurb: "The user's watch. Sends workouts and heart rate.",
    usedIn: "Today",
    journey: true,
    head: "fitbit (through Google's Health API):",
    steps: [
      {
        title: "the user gives consent, once",
        lines: [
          "Connect opens Google's sign-in and consent page",
          "asks for one thing: activity and fitness data,",
          "  read only",
          "offline access → a refresh token, so later syncs",
          "  need no new sign-in",
        ],
        code: {
          file: "app/google_health.py",
          show: [{ from: "# Exercise sessions and VO2 max", to: "SCOPE = " }, { fn: "consent_url" }],
          lit: [
            "SCOPE = ",
            ["\"scope\": SCOPE", "\"prompt\": \"consent\""],
          ],
        },
      },
      {
        title: "Google's code becomes tokens",
        lines: [
          "Google sends the user back with a one-time code",
          "the backend swaps it for an access token (good for",
          "  about an hour) and a refresh token",
          "the client secret stays in the backend",
        ],
        code: {
          file: "app/google_health.py",
          show: [{ fn: "_tokens" }, { fn: "exchange_code" }],
          lit: [
            ["\"access_token\": res[\"access_token\"]", "\"expires_at\""],
            ["res = _post_token({", "return _tokens(res)"],
          ],
        },
      },
      {
        title: "the account must have a Fitbit linked",
        lines: [
          "ask Google who this account is",
          "no Fitbit account linked → error 409",
        ],
        code: {
          file: "app/google_health.py",
          show: [{ fn: "check_linked" }],
          lit: [
            ["_get(access_token, \"identity\")", "no Fitbit account linked to it"],
          ],
        },
      },
      {
        title: "every request carries the access token",
        lines: [
          "GET …/users/me/<path>, the token in a header",
          "401 → \"reconnect Fitbit\"",
          "anything else but 200 → an error (502)",
          "no answer in 20 seconds → an error",
        ],
        code: {
          file: "app/google_health.py",
          show: [{ from: "API_URL = " }, { from: "TIMEOUT_S = " }, { fn: "_get" }],
          lit: [
            "API_URL = ",
            "TIMEOUT_S = 20.0",
            ["res = client.get(", "return res.json()"],
          ],
        },
      },
    ],
  },
  {
    id: "jev",
    name: "Jev",
    icon: "spark",
    blurb: "A model that picks one workout from the activities the code already checked. In Chat it also answers the code's questions about each message: is it urgent, does it ask for medical advice, is it on topic, does it change a setting.",
    usedIn: "Today, Chat",
    head: "ask_jev(state, questions):",
    steps: [
      {
        title: "the code writes the question and its options",
        lines: [
          "state    = what Jev is told about today: the goal",
          "           and what is left, time, place, energy,",
          "           mood, likes, recent workouts, declines",
          "question = \"which kind of activity?\"",
          "options  = one per category that has a candidate:",
          "           how many fit, their MET range, up to 3",
          "           examples, \"A category they like.\",",
          "           \"Picked before\"",
        ],
        code: {
          file: "app/prompt.py",
          show: [{ from: "HEADING_INSTRUCTIONS = (", to: ")" }, { fn: "build_heading_request" }],
          lit: [
            ["HEADING_INSTRUCTIONS = (", "they don't rule anything out"],
            ["thumbs = set(liked_categories)", "\"questions\": {\"heading\""],
          ],
        },
      },
      {
        title: "one request, 20 seconds at most",
        lines: [
          "POST the state and the questions to Jev",
          "no answer in 20 seconds, or not a 200 → an error",
        ],
        code: {
          file: "app/jev.py",
          show: [{ from: "JEV_URL = ", to: "JEV_TIMEOUT_S" }, { fn: "call_jev" }],
          lit: [
            "JEV_TIMEOUT_S = 20.0",
            ["headers = ", "return data[\"answers\"]"],
          ],
        },
      },
      {
        title: "the answer is a probability for each option",
        lines: [
          "answer = {\"probabilities\": {option: 0.72, …}}",
          "keep only the options we sent",
          "none of them match → an error, never a guess",
          "rank what is left, most likely first",
        ],
        code: {
          file: "app/suggest.py",
          show: [{ fn: "_probabilities" }, { fn: "rank_headings" }],
          lit: [
            ["a = answers.get(name)", "return probs"],
            ["by_key = {heading_key(h): h for h in headings}", "return [(by_key[k]"],
          ],
        },
      },
      {
        title: "no key → a stand-in answers",
        lines: [
          "without TYPESAFE_API_KEY a local mock scores the",
          "  options with a few simple rules",
          "same answer format, so the rest runs unchanged",
        ],
        code: {
          file: "app/jev.py",
          show: [{ fn: "has_api_key" }, { from: "# --- Mock", to: "# a stand-in for testing" }, { fn: "_softmax" }, { fn: "_choice" }],
          lit: [
            "return bool(os.environ.get(\"TYPESAFE_API_KEY\"))",
            ["# Used when TYPESAFE_API_KEY isn't set", "# a stand-in for testing the plumbing"],
            "return {\"type\": \"choice\"",
          ],
        },
      },
    ],
  },
  {
    id: "gpt",
    name: "ChatGPT",
    icon: "message",
    blurb: "Writes the Chat reply once the checks pass, using this user's numbers from Memory.",
    usedIn: "Chat",
    head: "write_reply(system_prompt, conversation):",
    steps: [
      {
        title: "what ChatGPT is told",
        lines: [
          "system prompt, in this order:",
          "  the Chat brief (a text file the team edits),",
          "    with the three fixed replies put into it",
          "  what it can show with its reply",
          "  the user's data from Memory, as JSON",
        ],
        code: {
          file: "app/chat_prompt.py",
          show: [{ fn: "build_system" }],
          lit: [
            ["system = brief", "return system"],
          ],
        },
      },
      {
        title: "one streaming call",
        lines: [
          "model = gpt-6-luna, unless CHAT_MODEL says another",
          "POST the system prompt and the conversation",
          "the reply comes in small pieces; each piece is",
          "  passed on as it arrives",
          "not a 200, or the stream breaks → an error that",
          "  never shows the API key",
        ],
        code: {
          file: "app/chat_writer.py",
          show: [{ from: "# The model that writes when", to: "DEFAULT_MODEL" }, { fn: "_write_openai" }],
          lit: [
            "DEFAULT_MODEL = ",
            ["body = {", "headers = "],
            ["with httpx.stream(\"POST\"", "raise WriterError(f\"The chat model returned"],
            ["if isinstance(chunk, dict) and chunk.get(\"error\")", "raise WriterError(f\"The chat model stopped"],
            ["piece = (choice.get(\"delta\")", "yield piece"],
            ["except httpx.HTTPError as e:", "raise WriterError(f\"Could not reach the chat model"],
          ],
        },
      },
      {
        title: "no key → a placeholder",
        lines: [
          "without OPENAI_API_KEY the reply is a fixed text",
          "  that says no chat model is connected",
          "so Chat still runs without ChatGPT",
        ],
        code: {
          file: "app/chat_writer.py",
          show: [{ from: "PLACEHOLDER = (", to: ")" }, { fn: "write" }],
          lit: [
            ["PLACEHOLDER = (", ")"],
            ["if not has_api_key():", "return"],
          ],
        },
      },
      {
        title: "it has no way to change anything",
        lines: [
          "it only writes text and picks a chart",
          "a message that asks to change a setting gets its",
          "  fixed sentence before ChatGPT is ever asked",
        ],
        code: {
          file: "app/main.py",
          show: [{ fn: "chat_from_memory" }],
          lit: [
            ["stopped, answers = _checked(", "return settings"],
          ],
        },
      },
    ],
  },
  {
    id: "db",
    name: "Database",
    icon: "database",
    blurb: "Where Memory keeps everything (SQLite).",
    usedIn: "Today, Progress, Chat",
    head: "database (one SQLite file):",
    steps: [
      {
        title: "one file",
        lines: [
          "path = backend/data/pha.db",
          "       (PHA_DB_PATH picks another file)",
          "every use: open a connection, commit on success,",
          "  always close",
        ],
        code: {
          file: "app/db.py",
          show: [{ from: "DEFAULT_PATH = " }, { fn: "db_path" }, { fn: "session" }],
          lit: [
            "DEFAULT_PATH = ",
            "return Path(os.environ.get(\"PHA_DB_PATH\", DEFAULT_PATH))",
            ["conn = connect()", "conn.close()"],
          ],
        },
      },
      {
        title: "Memory's 13 tables, named by group",
        lines: [
          "every table is named memory_<group>…",
          "e.g. memory_daily_workouts: one row per workout,",
          "     11 columns",
          "     key = user_id + id",
          "     source can only be manual or fitbit",
        ],
        code: {
          file: "app/memory.py",
          show: [{ from: "CREATE TABLE IF NOT EXISTS memory_daily_workouts (", to: ");" }],
          lit: [
            ["CREATE TABLE IF NOT EXISTS memory_daily_workouts (", ");"],
          ],
        },
      },
      {
        title: "add a row, or update the one that is there",
        lines: [
          "same key again → overwrite the columns this save",
          "  gives (a workout: all of them); keep the rest",
          "column names come from the code, never from",
          "  what was sent",
          "values go in as parameters, not as query text",
        ],
        code: {
          file: "app/memory.py",
          show: [{ fn: "_upsert" }],
          lit: [
            ["keys = list(keys)", "[row[c] for c in columns],"],
          ],
        },
      },
      {
        title: "what else is kept in the file",
        lines: [
          "activities:     a copy of the activity CSV",
          "suggestion_log: each Daily suggestion's questions",
          "                to Jev, and what came back",
          "fitbit_tokens:  each connected user's tokens",
          "app_state:      the app's state as one JSON",
          "                document per user",
        ],
        code: {
          file: "app/db.py",
          show: [{ from: "SCHEMA = \"\"\"", to: "\"\"\"" }],
          lit: [
            "CREATE TABLE IF NOT EXISTS app_state",
            "CREATE TABLE IF NOT EXISTS suggestion_log",
            "CREATE TABLE IF NOT EXISTS activities",
            "CREATE TABLE IF NOT EXISTS fitbit_tokens",
          ],
        },
      },
    ],
  },
];

export const boxOf = (id: BoxId): Box => BOXES.find((b) => b.id === id)!;
