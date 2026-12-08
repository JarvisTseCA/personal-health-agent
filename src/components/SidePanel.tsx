/**
 * The left side of the website, beside the phone on wide screens: the app's name, a short
 * introduction of the page the phone is on, and a line of small print. It follows the phone:
 * another page, another introduction (demo/pages.ts).
 */
import { PAGE_INTRO, type DemoPage } from "../demo/pages";

export function SidePanel({ page }: { page: DemoPage }) {
  return (
    <section className="desk-intro" aria-label="About this page">
      <h1>VO2 Max Pal</h1>
      <p aria-live="polite">{PAGE_INTRO[page]}</p>
      <p className="team">Demo build. Fitbit data and VO2 max readings are simulated unless a real Fitbit is connected through the backend.</p>
    </section>
  );
}
