/**
 * The live demo's QR code, large, in the middle of the website: the presenter opens it from the
 * demo controls so the room can scan it and open the demo on their phones.
 *
 * The picture is Kate's chosen design (2026-12-09): dark purple dots, three dark purple corner
 * frames with pink centres, and a pink heart with a heartbeat line in the middle. It is used as it
 * is. Its dots touch each other and its corners stay dark, which is what lets a phone read it:
 * with smaller dots the code no longer decodes once the picture is enlarged.
 *
 * It closes by its Close button, by a click on the dimmed page around it, and by Escape.
 */
import { useEffect, useRef } from "react";
import qrCode from "../assets/live-demo-qr.svg";
import { CloseIcon } from "./Icons";

/** Where the QR code leads: the demo as it is hosted on the web. */
export const LIVE_DEMO_URL = "https://jarvistseca.github.io/personal-health-agent/";
/** The same address as it is written under the code */
export const LIVE_DEMO_ADDRESS = "jarvistseca.github.io/personal-health-agent";
export const QR_TITLE = "Try the live demo";

export function QrDialog({ onClose }: { onClose: () => void }) {
  const close = useRef<HTMLButtonElement>(null);
  // The keyboard goes to the one thing to press, and stays in the dialog while it is open.
  useEffect(() => { close.current?.focus(); }, []);
  // It hears the keys before anything else and keeps Escape to itself: a sheet open on the phone
  // behind it closes on Escape too (Sheet.tsx), and that one stays open.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopImmediatePropagation();
        onClose();
      }
      if (e.key === "Tab") {
        e.preventDefault();
        close.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose]);

  return (
    <div className="qr-backdrop" onClick={onClose}>
      <div className="qr-dialog" role="dialog" aria-modal="true" aria-labelledby="qr-title" onClick={(e) => e.stopPropagation()}>
        <button ref={close} className="icon-btn qr-close" aria-label="Close" onClick={onClose}><CloseIcon /></button>
        <h2 id="qr-title">{QR_TITLE}</h2>
        <img className="qr-code" src={qrCode} alt="QR code that opens the live demo" width={980} height={980} />
        <p className="qr-address">{LIVE_DEMO_ADDRESS}</p>
      </div>
    </div>
  );
}
