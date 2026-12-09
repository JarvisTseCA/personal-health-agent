/**
 * What the backend page says about each box of the diagram: a sentence or two, the demo
 * flows that use it, and how it works, in steps.
 *
 * The steps are pseudocode, written from the backend's code: every rule and number in them
 * is one the code has. When the backend's rules change, change the steps with them.
 */
import type { DiagramIcon } from "./Diagram";

export type BoxId = "fitbitsync" | "daily" | "chat" | "mem" | "fitbit" | "jev" | "gpt" | "db";

/** One step of how a box works: what it is about, then its lines of pseudocode. */
export interface Step {
  /** Shown as a comment with the step's number in front: "# 1 save the check-in" */
  title: string;
  lines: string[];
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
      },
      {
        title: "keep the access token fresh",
        lines: [
          "still good 60 seconds from now → use it as it is",
          "otherwise → a new one from Google, with the",
          "            refresh token, and save it",
          "no refresh token → error 401, connect again",
        ],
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
      },
      {
        title: "the code works out each pick's MET-hours",
        lines: [
          "each pick: MET-hours = MET × minutes ÷ 60",
          "           (under 3 MET counts 0; none is offered)",
          "return 1 suggestion + up to 4 backups,",
          "       and today's numbers from step 2",
        ],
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
      },
    ],
  },
  {
    id: "mem",
    name: "Save user data",
    icon: "box",
    blurb: "Remembers each user: profile, goal and weekly plan, workouts. Works out every number on the screens: MET-hours, streak, goal.",
    usedIn: "Today, Progress, Chat",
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
      },
      {
        title: "read: only the groups asked for",
        lines: [
          "read(user, groups) → those groups, in the shape",
          "                     they were saved in",
          "a user nobody saved → the same shape, empty",
        ],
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
      },
    ],
  },
  {
    id: "fitbit",
    name: "Fitbit",
    icon: "watch",
    blurb: "The user's watch. Sends workouts and heart rate.",
    usedIn: "Today",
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
      },
      {
        title: "Google's code becomes tokens",
        lines: [
          "Google sends the user back with a one-time code",
          "the backend swaps it for an access token (good for",
          "  about an hour) and a refresh token",
          "the client secret stays in the backend",
        ],
      },
      {
        title: "the account must have a Fitbit linked",
        lines: [
          "ask Google who this account is",
          "no Fitbit account linked → error 409",
        ],
      },
      {
        title: "every request carries the access token",
        lines: [
          "GET …/users/me/<path>, the token in a header",
          "401 → \"reconnect Fitbit\"",
          "anything else but 200 → an error (502)",
          "no answer in 20 seconds → an error",
        ],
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
      },
      {
        title: "one request, 20 seconds at most",
        lines: [
          "POST the state and the questions to Jev",
          "no answer in 20 seconds, or not a 200 → an error",
        ],
      },
      {
        title: "the answer is a probability for each option",
        lines: [
          "answer = {\"probabilities\": {option: 0.72, …}}",
          "keep only the options we sent",
          "none of them match → an error, never a guess",
          "rank what is left, most likely first",
        ],
      },
      {
        title: "no key → a stand-in answers",
        lines: [
          "without TYPESAFE_API_KEY a local mock scores the",
          "  options with a few simple rules",
          "same answer format, so the rest runs unchanged",
        ],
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
      },
      {
        title: "no key → a placeholder",
        lines: [
          "without OPENAI_API_KEY the reply is a fixed text",
          "  that says no chat model is connected",
          "so Chat still runs without ChatGPT",
        ],
      },
      {
        title: "it has no way to change anything",
        lines: [
          "it only writes text and picks a chart",
          "a message that asks to change a setting gets its",
          "  fixed sentence before ChatGPT is ever asked",
        ],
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
      },
    ],
  },
];

export const boxOf = (id: BoxId): Box => BOXES.find((b) => b.id === id)!;
