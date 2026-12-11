/**
 * The backend's diagram, left to right: the app on the phone, the backend's three modules
 * (Connect, Suggest, Memory), and what each one uses outside the backend. Arrows meet the
 * modules' edges on both sides, not the functions inside them: Chat uses Jev as well as
 * ChatGPT, and the cards beside the diagram say which function uses what. It is the team's
 * backend picture as the backend is now: every box and arrow is built, so every line is solid.
 *
 * Every box but the app's can be pressed, to open its card beside the diagram. VO₂ Max Pal
 * and the button under it are one way back to the demo.
 */
import type { KeyboardEvent, ReactNode } from "react";
import type { BoxId } from "./boxes";

/** Line icons, drawn in a 24 × 24 box. */
const ICON = {
  phone: <><rect x="5" y="2" width="14" height="20" rx="2.5" /><path d="M12 18h.01" /></>,
  sync: (
    <>
      <path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8" />
      <path d="M21 3v5h-5" />
      <path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16" />
      <path d="M8 16H3v5" />
    </>
  ),
  target: <><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="5" /><circle cx="12" cy="12" r="1.5" /></>,
  chat: (
    <>
      <path d="M14 9a2 2 0 0 1-2 2H6l-3 3V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2z" />
      <path d="M18 9h2a2 2 0 0 1 2 2v11l-3-3h-6a2 2 0 0 1-2-2v-1" />
    </>
  ),
  box: (
    <>
      <rect x="2" y="3" width="20" height="5" rx="1" />
      <path d="M4 8v11a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8" />
      <path d="M10 12h4" />
    </>
  ),
  watch: (
    <>
      <rect x="6" y="5" width="12" height="14" rx="3" />
      <path d="M9 5V2h6v3M9 19v3h6v-3" />
      <path d="M8.5 12h1.8l1-2.2 1.6 4.4 1-2.2h1.6" />
    </>
  ),
  spark: (
    <path d="M9.94 15.5A2 2 0 0 0 8.5 14.06l-6.14-1.58a.5.5 0 0 1 0-.96L8.5 9.94A2 2 0 0 0 9.94 8.5l1.58-6.14a.5.5 0 0 1 .96 0l1.58 6.14a2 2 0 0 0 1.44 1.44l6.14 1.58a.5.5 0 0 1 0 .96l-6.14 1.58a2 2 0 0 0-1.44 1.44l-1.58 6.14a.5.5 0 0 1-.96 0z" />
  ),
  message: <><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /><path d="M8 8.5h8M8 12h5" /></>,
  database: (
    <>
      <ellipse cx="12" cy="5" rx="9" ry="3" />
      <path d="M3 5v14a9 3 0 0 0 18 0V5" />
      <path d="M3 12a9 3 0 0 0 18 0" />
    </>
  ),
} as const;
export type DiagramIcon = keyof typeof ICON;

/** One of the diagram's icons on its own, for the cards beside the diagram. */
export function BoxIcon({ name, size = 22 }: { name: DiagramIcon; size?: number }) {
  return <svg className="bp-icon" viewBox="0 0 24 24" width={size} height={size} aria-hidden>{ICON[name]}</svg>;
}

/** A printed look: the colour is laid down first, and the outline sits a little off it. */
function Plate({ x, y, w, h, rx, fill }: { x: number; y: number; w: number; h: number; rx: number; fill: string }) {
  return (
    <>
      <rect className={`bp-fill ${fill}`} x={x} y={y} width={w} height={h} rx={rx} />
      <rect className="bp-reg" x={x + 4} y={y - 3} width={w} height={h} rx={rx} />
    </>
  );
}

/** One of the backend's three modules: a soft plate with its name at the top, and its functions inside. */
function Module({ y, h, name }: { y: number; h: number; name: string }) {
  return (
    <>
      <Plate x={248} y={y} w={234} h={h} rx={20} fill="bp-back-soft" />
      <text className="bp-grp" x={365} y={y + 22} textAnchor="middle" dominantBaseline="central">{name}</text>
    </>
  );
}

/** A box with an icon and a name: a function of the backend (left column) or something it uses (right column). */
function Node({ x, y, h = 56, rx = 14, fill, icon, name, nameY = 28, children }: {
  x: number; y: number; h?: number; rx?: number; fill: string; icon: DiagramIcon; name: string; nameY?: number; children?: ReactNode;
}) {
  return (
    <>
      <Plate x={x} y={y} w={210} h={h} rx={rx} fill={fill} />
      <g className="bp-ic" transform={`translate(${x + 14} ${y + 16})`}>{ICON[icon]}</g>
      <text className="bp-nm" x={x + 50} y={y + nameY} dominantBaseline="central">{name}</text>
      {children}
    </>
  );
}

/** An arrow between a module's right edge and what it uses, with what travels along it written above.
 *  It stops as far from the module's outline as the "requests" arrows stop from its left side. */
function Uses({ y, label, bothWays = true }: { y: number; label: string; bothWays?: boolean }) {
  return (
    <>
      {bothWays
        ? <line className="bp-ln" x1={492} y1={y} x2={646} y2={y} markerStart="url(#bp-arrow)" markerEnd="url(#bp-arrow)" />
        : <line className="bp-ln" x1={646} y1={y} x2={492} y2={y} markerEnd="url(#bp-arrow)" />}
      <text className="bp-el" x={569} y={y - 14} textAnchor="middle" dominantBaseline="central">{label}</text>
    </>
  );
}

/** Enter or Space presses what has the keyboard's focus, as on a button. */
export function pressOn(act: () => void) {
  return (e: KeyboardEvent) => {
    if (e.key !== "Enter" && e.key !== " ") return;
    e.preventDefault();
    act();
  };
}

/** Where each box is pressed: a little more than the box itself, so the ring around it clears its outline. */
const HIT: { id: BoxId; name: string; x: number; y: number; h?: number }[] = [
  { id: "fitbitsync", name: "Fitbit sync", x: 260, y: 117 },
  { id: "daily", name: "Daily suggestion", x: 260, y: 243 },
  { id: "chat", name: "Chat", x: 260, y: 309 },
  { id: "mem", name: "Save user data", x: 260, y: 435, h: 126 },
  { id: "fitbit", name: "Fitbit", x: 654, y: 117 },
  { id: "jev", name: "Jev", x: 654, y: 243 },
  { id: "gpt", name: "ChatGPT", x: 654, y: 309 },
  { id: "db", name: "Database", x: 654, y: 435 },
];

export function Diagram({ selected, onSelect, onBack }: { selected: BoxId | null; onSelect: (box: BoxId) => void; onBack: () => void }) {
  return (
    <svg viewBox="-8 66 888 514" role="group" aria-label="What the backend does: Connect, Suggest and Memory, between the app and the services they use">
      <defs>
        <marker id="bp-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
          <path d="M1 1L9 5L1 9z" fill="currentColor" />
        </marker>
      </defs>

      {/* The app on the phone */}
      <Plate x={0} y={252} w={140} h={92} rx={16} fill="bp-front" />
      <g className="bp-ic" transform="translate(55 265) scale(1.25)">{ICON.phone}</g>
      <text className="bp-nm" x={72} y={318} textAnchor="middle" dominantBaseline="central">
        VO<tspan dy={5} fontSize="0.68em">2</tspan><tspan dy={-5}> Max Pal</tspan>
      </text>

      {/* Its requests go to each module */}
      <path className="bp-ln" d="M150 298H210" />
      <text className="bp-el" x={180} y={284} textAnchor="middle" dominantBaseline="central">requests</text>
      <path className="bp-ln" d="M210 152V488" />
      {[152, 298, 488].map((y) => <line key={y} className="bp-ln" x1={210} y1={y} x2={242} y2={y} markerEnd="url(#bp-arrow)" />)}

      <Module y={86} h={106} name="Connect" />
      <Node x={260} y={124} fill="bp-back" icon="sync" name="Fitbit sync" />

      <Module y={212} h={172} name="Suggest" />
      <Node x={260} y={250} fill="bp-back" icon="target" name="Daily suggestion" />
      <Node x={260} y={316} fill="bp-back" icon="chat" name="Chat" />

      <Module y={404} h={168} name="Memory" />
      <Node x={260} y={442} h={118} fill="bp-back" icon="box" name="Save user data">
        {["Profile", "Goal & weekly plan", "Workouts, numbers"].map((kept, i) => (
          <text key={kept} className="bp-el" x={310} y={498 + 18 * i} dominantBaseline="central">• {kept}</text>
        ))}
      </Node>

      {/* What each module uses */}
      <Uses y={152} label="workouts" bothWays={false} />
      <Uses y={278} label="picks + checks" />
      <Uses y={344} label="chat replies" />
      <Uses y={470} label="save / load" />
      <Node x={654} y={124} fill="bp-input" icon="watch" name="Fitbit" />
      <Node x={654} y={250} fill="bp-ai" icon="spark" name="Jev" />
      <Node x={654} y={316} fill="bp-ai" icon="message" name="ChatGPT" />
      <Node x={654} y={442} rx={16} fill="bp-input" icon="database" name="Database" nameY={19}>
        <text className="bp-ty" x={704} y={480} dominantBaseline="central">[SQLite]</text>
      </Node>

      {/* Each box opens its card. The one that is open keeps its ring. */}
      {HIT.map(({ id, name, x, y, h = 64 }) => (
        <rect key={id} className="bp-hit" x={x} y={y} width={218} height={h} rx={16}
          role="button" tabIndex={0} aria-label={name} aria-pressed={selected === id}
          onClick={() => onSelect(id)} onKeyDown={pressOn(() => onSelect(id))} />
      ))}

      {/* The way back: the app's box and the button under it are pressed as one */}
      <g className="bp-back-demo" aria-hidden>
        <rect className="bp-back-shadow" x={7} y={359} width={140} height={36} rx={12} />
        <rect x={4} y={356} width={140} height={36} rx={12} />
        <text x={74} y={374} textAnchor="middle" dominantBaseline="central">← Back to the demo</text>
      </g>
      <rect className="bp-hit" x={-4} y={241} width={156} height={159} rx={16}
        role="button" tabIndex={0} aria-label="Back to the demo" onClick={onBack} onKeyDown={pressOn(onBack)} />
    </svg>
  );
}
