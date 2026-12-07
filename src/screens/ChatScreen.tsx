import { useEffect, useMemo, useRef, useState } from "react";
import { AiNotice } from "../components/AiNotice";
import { SendIcon } from "../components/Icons";
import { UserMessage } from "../components/UserMessage";
import { fmt, fmtGoal } from "../lib/met";
import { hi } from "../lib/userName";
import { agentFor, NO_REPLY } from "../services/agent";
import { openConfirmation, typedAnswer } from "../services/chatChanges";
import { starterSuggestions } from "../services/mockResponses";
import { newId, useStore } from "../state/store";
import { clinicianTurnKind } from "../services/clinicianChat";
import type { ChatMessage } from "../state/types";

/**
 * Chat: free-form questions to the same agent as Today, answered with the user's own numbers.
 * With the backend the answer comes from there (two checks, then a model writes); without it,
 * from the app's own script (services/agent.ts).
 *
 * With the backend the user can also change three settings by asking: the agent lists the
 * changes, and they are saved once the user says yes, by a button or typed (services/chatChanges.ts).
 */
export function ChatScreen() {
  const { state, dispatch, ctx, session } = useStore();
  const agent = useMemo(() => agentFor(session), [session]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);

  const greeting: ChatMessage = {
    id: "greeting",
    role: "agent",
    text: `${hi(state.profile.name)} You're at ${fmt(ctx.week.done)} of ${fmtGoal(ctx.goal)} MET-hours this week${ctx.vo2 ? `, and your VO2 max is ${ctx.vo2.latest}` : ""}. Ask me anything: what counts, what VO2 max is, or how trophies work.${state.clinician.entries.length ? " I also have the feedback you shared from your clinician." : " After a visit, you can tell me what your clinician said."}`,
    suggestions: starterSuggestions(ctx),
  };
  const messages = [greeting, ...state.chat];
  const lastAgent = [...messages].reverse().find((m) => m.role === "agent");
  /** The agent's question "Save it?" that is still waiting for the user's yes or no. */
  const toConfirm = busy ? undefined : openConfirmation(state.chat);
  const answerChanges = (id: string, answer: "yes" | "no", text: string) =>
    dispatch({ type: "answerChatChanges", id, answer, text, at: Date.now() });

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [state.chat]);

  /** `before` is the conversation the message follows (shorter when resending an edit). */
  const send = async (text: string, before: ChatMessage[] = state.chat) => {
    const t = text.trim();
    if (!t || busy) return;
    setInput("");
    setSelected(null);
    // A typed yes or no to "Save it?" is the same as its button. Anything else is a new message, and nothing is saved.
    const waiting = openConfirmation(before);
    const answer = waiting && typedAnswer(t, waiting.attached);
    if (waiting && answer) {
      answerChanges(waiting.id, answer, t);
      return;
    }
    // Feedback from the user's clinician: saved as a note, with the agent's reply (services/clinicianChat.ts).
    if (clinicianTurnKind({ ...state, chat: before }, t)) {
      dispatch({ type: "clinicianChat", text: t });
      return;
    }
    setBusy(true);
    const userMsg: ChatMessage = { id: newId("u"), role: "user", text: t, at: Date.now() };
    dispatch({ type: "addMessage", message: userMsg });
    const agentId = newId("a");
    // The reply arrives a few words at a time: each piece is shown, and the whole reply is saved once at the end.
    dispatch({ type: "addMessage", message: { id: agentId, role: "agent", text: "" }, unfinished: true });

    const { stream, suggestions, kind, attached } = agent.reply([...before, userMsg], ctx);
    let acc = "";
    try {
      for await (const chunk of stream) {
        acc += chunk;
        dispatch({ type: "updateMessage", id: agentId, text: acc, unfinished: true });
      }
      dispatch({ type: "updateMessage", id: agentId, text: acc, suggestions, reply: kind?.(), attached: attached?.() });
    } catch {
      dispatch({ type: "updateMessage", id: agentId, text: NO_REPLY });
    } finally {
      setBusy(false);
    }
  };

  /** Save on an edited message: drop it and everything after, then send the new text. */
  const resend = (id: string, text: string) => {
    const i = state.chat.findIndex((m) => m.id === id);
    if (i < 0 || busy) return;
    dispatch({ type: "editChat", id });
    send(text, state.chat.slice(0, i));
  };

  return (
    <>
      <div className="screen" ref={scroller}>
        <div className="screen-head">
          <div>
            <h1>Chat</h1>
            <p className="sub">The same agent as Today, for questions in your own words</p>
          </div>
        </div>
        <AiNotice />
        <div className="chat" aria-live="polite">
          {messages.map((m) => (
            <div key={m.id} style={{ display: "contents" }}>
              {m.role === "user" ? (
                <UserMessage
                  text={m.text}
                  at={m.at}
                  selected={selected === m.id}
                  onSelect={() => setSelected(selected === m.id ? null : m.id)}
                  onSave={(text) => resend(m.id, text)}
                  disabled={busy}
                />
              ) : (
                <div className={`msg ${m.role}`}>
                  {m.text || <span className="typing" aria-label="The agent is typing"><i /><i /><i /></span>}
                </div>
              )}
              {toConfirm?.id === m.id && (
                <div className="msg-suggestions" role="group" aria-label="Save these changes?">
                  <button className="chip chip-strong" onClick={() => answerChanges(m.id, "yes", toConfirm.attached.yes)}>{toConfirm.attached.yes}</button>
                  <button className="chip" onClick={() => answerChanges(m.id, "no", toConfirm.attached.no)}>{toConfirm.attached.no}</button>
                </div>
              )}
              {m === lastAgent && !busy && m.suggestions && (
                <div className="msg-suggestions">
                  {m.suggestions.map((s) => (
                    <button key={s} className="chip" onClick={() => send(s)}>{s}</button>
                  ))}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
      <form className="composer" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <label className="sr-only" htmlFor="chat-input">Message the agent</label>
        <input id="chat-input" placeholder="Ask about your week or an activity" value={input} onChange={(e) => setInput(e.target.value)} autoComplete="off" />
        <button type="submit" aria-label="Send" disabled={!input.trim() || busy}><SendIcon /></button>
      </form>
    </>
  );
}
