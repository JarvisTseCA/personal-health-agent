import { useEffect, useRef, type ReactNode } from "react";
import { useCovered } from "../demo/frame";

interface Props {
  title: string;
  onClose: () => void;
  children: ReactNode;
}

/** Bottom sheet that slides up inside the phone frame. */
export function Sheet({ title, onClose, children }: Props) {
  const ref = useRef<HTMLDivElement>(null);
  // Focus moves to the sheet once, when it opens. Without a scroll: the sheet is still sliding up
  // from below the frame, and bringing it "into view" would scroll the phone frame itself.
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  // Escape closes the sheet, unless a demo flow covers the app: the sheet is out of sight then and stays open.
  const covered = useCovered();
  useEffect(() => {
    if (covered) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose, covered]);

  return (
    <>
      <div className="sheet-backdrop" onClick={onClose} />
      <div className="sheet" role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} ref={ref}>
        <div className="grabber" />
        {children}
      </div>
    </>
  );
}
