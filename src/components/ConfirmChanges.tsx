/**
 * The agent's "Save it?" in Chat (services/chatChanges.ts): the sentence with what would change
 * in bold, and the buttons under it. With two changes or more, "Edit" opens the changes as a
 * list to pick from: all picked to start with, "Save selected" saves the picked ones, and
 * "Cancel" goes back to the buttons with nothing saved.
 */
import { boldParts, pickedOf, type TextPart } from "../services/chatChanges";
import type { ChangePhrase, ConfirmChanges } from "../state/types";

/** A sentence with its bold parts. */
export function Bolded({ parts }: { parts: TextPart[] }) {
  return <>{parts.map((p, i) => (p.bold ? <b key={i}>{p.text}</b> : p.text))}</>;
}

/** The agent's sentence that lists the changes: what would change is in bold. */
export function ConfirmSentence({ text, attached }: { text: string; attached: ConfirmChanges }) {
  return attached.phrases ? <Bolded parts={boldParts(text, attached.phrases)} /> : <>{text}</>;
}

interface PickerProps {
  phrases: ChangePhrase[];
  /** Which changes are picked, by position */
  checked: boolean[];
  onToggle: (i: number) => void;
  save: string;
  cancel: string;
  onSave: () => void;
  onCancel: () => void;
}

/** The changes one per row, each with a checkbox. "Save selected" needs at least one picked. */
export function ChangePicker({ phrases, checked, onToggle, save, cancel, onSave, onCancel }: PickerProps) {
  return (
    <div className="confirm-pick" role="group" aria-label="Pick the changes to save">
      {phrases.map((p, i) => (
        <label key={i} className="confirm-row">
          <input type="checkbox" checked={checked[i]} onChange={() => onToggle(i)} />
          <span><Bolded parts={boldParts(p.text, [p])} /></span>
        </label>
      ))}
      <div className="msg-suggestions">
        <button className="chip chip-strong" disabled={!checked.some(Boolean)} onClick={onSave}>{save}</button>
        <button className="chip" onClick={onCancel}>{cancel}</button>
      </div>
    </div>
  );
}

interface QuestionProps {
  attached: ConfirmChanges;
  /** The list to pick from, when "Edit" opened it: which changes are picked, by position. null: the buttons. */
  checked: boolean[] | null;
  /** Open the list, change what is picked, or (null) go back to the buttons. */
  onPick: (checked: boolean[] | null) => void;
  onYes: () => void;
  onNo: () => void;
  /** "Save selected": the positions of the picked changes */
  onSaveSelected: (kept: number[]) => void;
}

/**
 * The buttons under the sentence, or, after "Edit", the list to pick from. The Chat screen holds
 * what is picked, so a typed yes while the list is open saves the picked changes too.
 */
export function ConfirmQuestion({ attached, checked, onPick, onYes, onNo, onSaveSelected }: QuestionProps) {
  const { edit, phrases } = attached;
  const canPick = !!edit && !!phrases && attached.changes.length > 1;

  if (canPick && checked) {
    return (
      <ChangePicker
        phrases={phrases}
        checked={checked}
        onToggle={(i) => onPick(checked.map((on, at) => (at === i ? !on : on)))}
        save={edit.save}
        cancel={edit.cancel}
        onSave={() => onSaveSelected(pickedOf(checked))}
        onCancel={() => onPick(null)}
      />
    );
  }
  return (
    <div className="msg-suggestions" role="group" aria-label="Save these changes?">
      <button className="chip chip-strong" onClick={onYes}>{attached.yes}</button>
      {canPick && <button className="chip" onClick={() => onPick(attached.changes.map(() => true))}>{edit.button}</button>}
      <button className="chip" onClick={onNo}>{attached.no}</button>
    </div>
  );
}
