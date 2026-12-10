/**
 * The bar across the top of the website on phones and tablets (under 1080px wide, styles.css).
 * A wide screen shows the demo flows, the app and the demo controls side by side; a small one
 * shows one of the three at a time, and this bar picks which. It stays at the top however far
 * the part under it is scrolled.
 *
 * The two parts not picked stay as they are, out of sight: coming back finds the app's page, the
 * conversation, the open flow and the controls unchanged (App.tsx).
 */
export type Pane = "flows" | "app" | "controls";

export const PANES: Array<{ id: Pane; label: string }> = [
  { id: "flows", label: "Demo flows" },
  { id: "app", label: "App" },
  { id: "controls", label: "Demo controls" },
];

export function SwitchBar({ pane, choose }: { pane: Pane; choose: (to: Pane) => void }) {
  return (
    <nav className="switch-bar" aria-label="Parts of the demo">
      {PANES.map(({ id, label }) => (
        <button key={id} className="switch-tab" aria-pressed={pane === id} onClick={() => choose(id)}>{label}</button>
      ))}
    </nav>
  );
}
