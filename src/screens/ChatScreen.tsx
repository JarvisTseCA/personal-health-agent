import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { AiNotice } from "../components/AiNotice";
import { useArrivals } from "../components/Motion";
import { useDemoReveal, useTypedOut } from "../demo/reveal";
import { TAP_TIME } from "../demo/rhythm";
import { ChatChartView } from "../components/ChatChart";
import { ConfirmQuestion, ConfirmSentence } from "../components/ConfirmChanges";
import { SendIcon } from "../components/Icons";
import { UserMessage } from "../components/UserMessage";
import { addressed, CHAT_GREETINGS, pickIndex } from "../lib/greetings";
import { agentFor, NO_REPLY } from "../services/agent";
import { answerTyped, openConfirmation, saidText } from "../services/chatChanges";
import { answerToOffer, openSyncOffer, type OpenSyncOffer } from "../services/chatCharts";
import { STARTER_SUGGESTIONS } from "../services/mockResponses";
import { newId, useFitbitSync, useStore } from "../state/store";
import { useDemoFrame, useDemoView } from "../demo/frame";
import { clinicianTurnKind } from "../services/clinicianChat";
import type { ChatMessage } from "../state/types";

/** The greeting Chat opened with last time, so opening it again brings another one. */
let lastGreeting: number | null = null;

/**
 * Chat: free-form questions to the same agent as Today, answered with the user's own numbers.
 * It opens with one of ten short greetings, by name, picked when the tab opens and kept while it stays open.
 * With the backend the answer comes from there (two checks, then a model writes); without it,
 * from the app's own script (services/agent.ts).
 *
 * With the backend the user can also change three settings by asking: the agent lists the
 * changes, what would change in bold, and they are saved once the user says yes, by a button or
 * typed. With two changes or more, "Edit" lets them pick which ones to save (services/chatChanges.ts).
 * And a reply can show the user's own data as one of four fixed charts, kept with the message
 * (services/chatCharts.ts). When the day they asked about has no workouts, the agent offers to
 * get the latest from their Fitbit: on a yes the app syncs, as on Today, and asks again.
 *
 * In a demo flow the greeting is always the first one, and what is typed in the box and the list
 * "Edit" opens come from the flow's image (demo/types.ts, ChatView).
 */
export function ChatScreen() {
  const { state, dispatch, ctx, session } = useStore();
  const agent = useMemo(() => agentFor(session), [session]);
  /** A demo flow's image; outside a demo there is none. */
  const shown = useDemoView();
  const inDemo = shown !== null;
  const [ownInput, setInput] = useState("");
  // In a demo the question is typed into the box letter by letter, once the finger has pressed it.
  const demoTyping = useTypedOut(shown?.chat?.input, shown?.point ? TAP_TIME : 0, useDemoFrame()?.ms ?? 0);
  const input = inDemo ? demoTyping.typed : ownInput;
  /** In a demo flow, the image's messages play in one by one. */
  const reveal = useDemoReveal();
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const scroller = useRef<HTMLDivElement>(null);
  /** What the Sync Fitbit button on Today does. */
  const syncFitbit = useFitbitSync();

  const [hello] = useState(() => (inDemo ? 0 : pickIndex(CHAT_GREETINGS.length, Math.random(), (i) => i === lastGreeting)));
  useEffect(() => {
    if (!inDemo) lastGreeting = hello;
  }, [hello, inDemo]);
  const greeting: ChatMessage = {
    id: "greeting",
    role: "agent",
    text: addressed(CHAT_GREETINGS[hello], state.profile.name),
    suggestions: STARTER_SUGGESTIONS,
  };
  const messages = [greeting, ...state.chat];
  /** Messages that come while Chat is open float in; the ones already there stay still. */
  const arrived = useArrivals(messages.map((m) => m.id));
  const lastAgent = [...messages].reverse().find((m) => m.role === "agent");
  /** The agent's question "Save it?" that is still waiting for the user's yes or no. */
  const toConfirm = busy ? undefined : openConfirmation(state.chat);
  /** The list "Edit" opened under that question: which message it belongs to and what is picked. */
  const [ownPicking, setPicking] = useState<{ id: string; checked: boolean[] } | null>(null);
  const picking = shown?.chat?.picking && toConfirm ? { id: toConfirm.id, checked: shown.chat.picking } : ownPicking;
  const pickedFor = (id: string) => (picking?.id === id ? picking.checked : null);
  /** `only`: "Save selected", the positions of the changes the user left picked. */
  const answerChanges = (id: string, answer: "yes" | "no", text: string, only?: number[]) => {
    setPicking(null);
    dispatch({ type: "answerChatChanges", id, answer, text, at: Date.now(), ...(only ? { only } : {}) });
  };
  /** The agent's offer to get the latest from the user's Fitbit that is still waiting for a yes or no. */
  const toSync = busy ? undefined : openSyncOffer(state.chat);

  /** The agent's reply to a conversation that ends with the user's message; `first` runs before the agent is asked. */
  const replyTo = async (history: ChatMessage[], first?: () => Promise<void> | void) => {
    setBusy(true);
    const agentId = newId("a");
    // The reply arrives a few words at a time: each piece is shown, and the whole reply is saved once at the end.
    dispatch({ type: "addMessage", message: { id: agentId, role: "agent", text: "" }, unfinished: true });
    let acc = "";
    try {
      await first?.();
      const { stream, suggestions, kind, attached } = agent.reply(history, ctx);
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

  const answerSync = (offer: OpenSyncOffer, answer: "yes" | "no", text: string, before: ChatMessage[] = state.chat) => {
    const message: ChatMessage = { id: newId("u"), role: "user", text, at: Date.now() };
    dispatch({ type: "answerSyncOffer", id: offer.id, answer, message });
    // Yes: sync as on Today, then the agent answers the question again with what came in (it waits until that is saved).
    if (answer === "yes") replyTo([...before, message], syncFitbit);
  };

  useEffect(() => {
    scroller.current?.scrollTo({ top: scroller.current.scrollHeight, behavior: "smooth" });
  }, [state.chat, reveal.beat]);

  /** `before` is the conversation the message follows (shorter when resending an edit). */
  const send = async (text: string, before: ChatMessage[] = state.chat) => {
    const t = text.trim();
    if (!t || busy) return;
    setInput("");
    setSelected(null);
    // A typed yes or no to "Save it?" is the same as its button; with the list to pick from open, yes is
    // "Save selected". Anything else is a new message, and nothing is saved.
    const waiting = openConfirmation(before);
    const typed = waiting && answerTyped(t, waiting.attached, pickedFor(waiting.id));
    setPicking(null);
    if (waiting && typed) {
      answerChanges(waiting.id, typed.answer, typed.text, typed.only);
      return;
    }
    // The same for "Want me to get the latest from your Fitbit?".
    const offer = openSyncOffer(before);
    const synced = offer && answerToOffer(t, offer.attached);
    if (offer && synced) {
      answerSync(offer, synced, t, before);
      return;
    }
    // Feedback from the user's clinician: saved as a note, with the agent's reply (services/clinicianChat.ts).
    if (clinicianTurnKind({ ...state, chat: before }, t)) {
      dispatch({ type: "clinicianChat", text: t });
      return;
    }
    const userMsg: ChatMessage = { id: newId("u"), role: "user", text: t, at: Date.now() };
    dispatch({ type: "addMessage", message: userMsg });
    await replyTo([...before, userMsg]);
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
          {messages.filter((m) => !reveal.hidden.has(m.id)).map((m) => (
            <div key={m.id} className={arrived(m.id) || reveal.coming.has(m.id) ? "arrive-group" : undefined} style={{ display: "contents" }}>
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
                  {!m.text ? <span className="typing" aria-label="The agent is typing"><i /><i /><i /></span>
                    : m.attached?.kind === "confirm_changes" ? <ConfirmSentence text={m.text} attached={m.attached} />
                    : m.text}
                </div>
              )}
              {/* A chart that comes with a reply draws itself in; one already there when Chat opens stands still. */}
              {m.attached?.kind === "chart" && <ChatChartView chart={m.attached} drawIn={arrived(m.id) || reveal.coming.has(m.id)} />}
              {toConfirm?.id === m.id && (
                <ConfirmQuestion
                  attached={toConfirm.attached}
                  checked={pickedFor(m.id)}
                  onPick={(checked) => setPicking(checked && { id: m.id, checked })}
                  onYes={() => answerChanges(m.id, "yes", toConfirm.attached.yes)}
                  onNo={() => answerChanges(m.id, "no", toConfirm.attached.no)}
                  onSaveSelected={(kept) => answerChanges(m.id, "yes", saidText(toConfirm.attached, kept), kept)}
                />
              )}
              {toSync?.id === m.id && (
                <div className="msg-suggestions" role="group" aria-label="Get the latest from your Fitbit?">
                  <button className="chip chip-strong" onClick={() => answerSync(toSync, "yes", toSync.attached.yes)}>{toSync.attached.yes}</button>
                  <button className="chip" onClick={() => answerSync(toSync, "no", toSync.attached.no)}>{toSync.attached.no}</button>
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
          {reveal.dots && <div className="msg agent arrive"><span className="typing" aria-label="The agent is typing"><i /><i /><i /></span></div>}
        </div>
      </div>
      <form className={`composer${demoTyping.typing ? " demo-typing" : ""}`} onSubmit={(e) => { e.preventDefault(); send(input); }}>
        <label className="sr-only" htmlFor="chat-input">Message the agent</label>
        <MessageBox value={input} onChange={setInput} />
        {demoTyping.typing && <DemoCaret text={input} />}
        <button type="submit" aria-label="Send" disabled={!input.trim() || busy}><SendIcon /></button>
      </form>
    </>
  );
}

/**
 * The message box. A long message wraps onto more lines and the box grows with it, up to four
 * lines, and scrolls after that, so all of what is typed can be read (Kate, 2026-12-08: a long
 * question ran past the box's edge). Enter sends; Shift+Enter starts a new line.
 */
function MessageBox({ value, onChange }: { value: string; onChange: (text: string) => void }) {
  const box = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    // As tall as its lines; the CSS max-height stops it at four.
    el.style.height = "auto";
    el.style.height = `${el.scrollHeight + el.offsetHeight - el.clientHeight}px`;
  }, [value]);
  return (
    <textarea
      ref={box}
      id="chat-input"
      rows={1}
      placeholder="Ask about your week or an activity"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      onKeyDown={(e) => {
        if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
        e.preventDefault();
        e.currentTarget.form?.requestSubmit();
      }}
      autoComplete="off"
    />
  );
}

/**
 * A demo's blinking cursor in the message box, just after what is typed so far, on whichever line
 * that is: a copy of the box's lines, drawn over it with the letters hidden, ends in the cursor.
 * The box itself is never focused in a demo (the page around the phone keeps the keyboard); it
 * keeps its last line in view.
 */
function DemoCaret({ text }: { text: string }) {
  const lines = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const copy = lines.current;
    const box = copy?.parentElement?.querySelector("textarea");
    if (!copy || !box) return;
    const style = getComputedStyle(box);
    Object.assign(copy.style, {
      left: `${box.offsetLeft}px`,
      top: `${box.offsetTop}px`,
      width: `${box.offsetWidth}px`,
      height: `${box.offsetHeight}px`,
      padding: style.padding,
      borderWidth: style.borderWidth,
      font: style.font,
      letterSpacing: style.letterSpacing,
    });
    box.scrollTop = box.scrollHeight;
    copy.scrollTop = box.scrollTop;
  }, [text]);
  return (
    <div ref={lines} className="demo-caret-lines" aria-hidden="true">
      <span className="demo-caret-text">{text}</span><span className="demo-caret" />
    </div>
  );
}
