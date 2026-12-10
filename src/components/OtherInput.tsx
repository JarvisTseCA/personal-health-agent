import { useEffect, useId, useRef, useState } from "react";
import { useDemoFrame } from "../demo/frame";
import { useTypedOut } from "../demo/reveal";
import { TAP_TIME } from "../demo/rhythm";
import { SendIcon } from "./Icons";

interface Props {
  onSubmit: (text: string) => void;
  placeholder?: string;
  /** Accessible name for the box */
  label?: string;
  /** Feedback shown under the box after a submit (e.g. "Added cycling") */
  hint?: string | null;
  /** Starting text, e.g. the answer being edited; focuses the box */
  initial?: string;
  /**
   * Only in a demo flow's image: what the image shows typed in the box ("" for an empty one).
   * Missing outside a demo, where the box is the user's own.
   */
  demoText?: string;
}

/**
 * The "Other" option: a blank text box that sits below every set of choices,
 * so the user can always type instead of tapping.
 */
export function OtherInput({ onSubmit, placeholder = "Other: type your own answer", label = "Other answer", hint, initial, demoText }: Props) {
  const id = useId();
  const [ownText, setText] = useState(initial ?? "");
  // In a demo the text is typed in letter by letter, once the finger has pressed the box.
  const frame = useDemoFrame();
  const demoTyping = useTypedOut(demoText, frame?.view.point ? TAP_TIME : 0, frame?.ms ?? 0);
  const text = demoText === undefined ? ownText : demoTyping.typed;
  const box = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (initial) box.current?.focus();
  }, [initial]);
  const send = () => {
    const t = text.trim();
    if (!t) return;
    onSubmit(t);
    setText("");
  };
  return (
    <div className={`other-input${demoTyping.typing ? " demo-typing" : ""}`}>
      <form onSubmit={(e) => { e.preventDefault(); send(); }}>
        <label className="sr-only" htmlFor={id}>{label}</label>
        <input id={id} ref={box} value={text} placeholder={placeholder} onChange={(e) => setText(e.target.value)} autoComplete="off" />
        <button type="submit" aria-label="Send" disabled={!text.trim()}><SendIcon /></button>
      </form>
      {hint && <p className="xs other-hint" role="status">{hint}</p>}
    </div>
  );
}
