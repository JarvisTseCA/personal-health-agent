/**
 * The live demo's QR code: the dialog the demo controls open, and the picture in it.
 *
 * A phone has to be able to read the picture, which no test here can try. What the tests hold
 * on to is what Kate's notes say keeps it readable (2026-12-09): the dots touch each other, and
 * the three corner frames stay dark.
 */
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import picture from "../assets/live-demo-qr.svg?raw";
import { LIVE_DEMO_ADDRESS, LIVE_DEMO_URL, QR_TITLE, QrDialog } from "./QrDialog";

const dialog = () => renderToStaticMarkup(<QrDialog onClose={() => {}} />);

describe("the live demo's QR code", () => {
  it("opens as a dialog with its title, the code and the address under it", () => {
    const html = dialog();
    expect(html).toMatch(/<div class="qr-dialog" role="dialog" aria-modal="true" aria-labelledby="qr-title">/);
    expect(html).toContain(`<h2 id="qr-title">${QR_TITLE}</h2>`);
    expect(QR_TITLE).toBe("Try the live demo");
    expect(html).toMatch(/<img class="qr-code" src="[^"]*live-demo-qr[^"]*\.svg"/);
    expect(html).toContain(`<p class="qr-address">${LIVE_DEMO_ADDRESS}</p>`);
    // In that order: the title, the code, the address.
    expect(html.indexOf(QR_TITLE)).toBeLessThan(html.indexOf("qr-code"));
    expect(html.indexOf("qr-code")).toBeLessThan(html.indexOf("qr-address"));
  });

  it("names the live demo's address, written without the https:// in front", () => {
    expect(LIVE_DEMO_URL).toBe("https://jarvistseca.github.io/personal-health-agent/");
    expect(LIVE_DEMO_ADDRESS).toBe("jarvistseca.github.io/personal-health-agent");
    expect(LIVE_DEMO_URL).toBe(`https://${LIVE_DEMO_ADDRESS}/`);
  });

  it("has one thing to press: Close", () => {
    const pressed = [...dialog().matchAll(/<button\b[^>]*>/g)].map(([tag]) => tag);
    expect(pressed).toHaveLength(1);
    expect(pressed[0]).toContain('aria-label="Close"');
  });

  it("is the chosen picture, with what keeps it readable: touching dots and dark corners", () => {
    // 41 by 41 dots' worth, 20 units each, with four dots' width of quiet edge around them.
    expect(picture).toContain('viewBox="0 0 980 980"');
    const dots = [...picture.matchAll(/<circle cx="([\d.]+)" cy="([\d.]+)" r="([\d.]+)" fill="(#[0-9A-F]+)"\/>/g)];
    expect(dots.length).toBe(707);
    expect(picture.match(/<circle\b/g)).toHaveLength(dots.length);
    for (const [, cx, cy, r, fill] of dots) {
      // Half a cell wide each way, on the grid of cells: neighbours touch.
      expect(r).toBe("10");
      expect((Number(cx) - 90) % 20).toBe(0);
      expect((Number(cy) - 90) % 20).toBe(0);
      expect(fill).toBe("#1F1B3A");
    }
    // The three corner frames: dark purple, with a pink centre.
    const frames = [...picture.matchAll(/<rect x="(\d+)" y="(\d+)" width="120" height="120" rx="44" fill="none" stroke="#1F1B3A" stroke-width="20"\/>/g)];
    expect(frames.map(([, x, y]) => `${x},${y}`)).toEqual(["90,90", "770,90", "90,770"]);
    expect(picture.match(/<rect x="\d+" y="\d+" width="60" height="60" rx="30" fill="#C2457B"\/>/g)).toHaveLength(3);
    // The heart in the middle, with its heartbeat line.
    expect(picture).toMatch(/<path d="M 490 557\.2 [^"]+ Z" fill="#C2457B"\/>/);
    expect(picture).toMatch(/<polyline points="[^"]+" fill="none" stroke="#F6F5FB"/);
  });
});
