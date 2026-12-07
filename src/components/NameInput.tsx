/**
 * The user's name, in Settings. It is saved when the user leaves the box or presses Enter,
 * not on every letter, so the name Chat uses changes once. An empty box means no name.
 */
import { useEffect, useId, useState } from "react";
import { cleanName, NAME_MAX } from "../lib/userName";

interface Props {
  name: string;
  onChange: (name: string) => void;
}

export function NameInput({ name, onChange }: Props) {
  const id = useId();
  const [text, setText] = useState(name);
  useEffect(() => setText(name), [name]);
  const commit = () => {
    const next = cleanName(text);
    setText(next);
    if (next !== name) onChange(next);
  };
  return (
    <>
      <label className="sr-only" htmlFor={id}>Your name</label>
      <input
        id={id} className="name-box" value={text} maxLength={NAME_MAX} autoComplete="given-name"
        placeholder="Your first name or a nickname"
        onChange={(e) => setText(e.target.value)} onBlur={commit}
        onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
      />
    </>
  );
}
