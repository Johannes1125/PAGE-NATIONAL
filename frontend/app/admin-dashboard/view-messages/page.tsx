"use client";

import { ArrowLeft, Check, CheckCheck, Paperclip, Search, SendHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { messagesApi, type ChatMessage, type ConversationSummary, type ConversationTag, type ReplyDraft } from "../../lib/messages-api";
import AdminSidebarLayout from "../components/AdminSidebarLayout";
import { attachmentUrl, mergeMessages } from "./message-history";
import "./view-messages.css";
import "../admin-dashboard.css";

const tags: { id: ConversationTag; label: string }[] = [
  { id: "admin", label: "Admin" },
  { id: "organization", label: "Organization" },
  { id: "users", label: "Users" },
];
const emptyDraft: ReplyDraft = { subject: "Re: Follow-up", text: "", attachment: null };
const mobileQuery = "(max-width: 760px)";
const summaryDate = new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" });
type ThreadHistory = { messages: ChatMessage[]; loaded: boolean };

function subscribeToViewport(callback: () => void) {
  const viewport = window.matchMedia(mobileQuery);
  viewport.addEventListener("change", callback);
  return () => viewport.removeEventListener("change", callback);
}

function initials(name: string) {
  return name.trim().split(/\s+/).map((part) => part[0]).slice(0, 2).join("").toUpperCase() || "U";
}

function MessageBubble({ message }: { message: ChatMessage }) {
  const read = message.status === "read" || message.status === "seen";
  return (
    <article className={`message-bubble ${message.isMine ? "message-bubble--admin" : "message-bubble--other"}`}>
      {!message.isMine && <p className="message-bubble__sender">{message.senderName}</p>}
      {message.subject && <p className="message-bubble__subject">{message.subject}</p>}
      {message.text && <p>{message.text}</p>}
      {message.attachments.map((attachment) => {
        const url = attachmentUrl(attachment.filePath);
        return (
          <div className="message-bubble__files" key={attachment.id}>
            <Paperclip size={12} aria-hidden="true" />
            {url ? <a href={url} target="_blank" rel="noopener noreferrer">{attachment.fileName}</a> : attachment.fileName}
          </div>
        );
      })}
      <div className="message-bubble__footer">
        {message.createdAt
          ? <time className="message-bubble__time" dateTime={message.createdAt}>{message.timestamp}</time>
          : <span className="message-bubble__time">{message.timestamp}</span>}
        {message.isMine && (
          <span className="message-bubble__status" aria-label={read ? "Seen" : "Sent"} title={read ? "Seen" : "Sent"}>
            {read ? <CheckCheck size={12} /> : <Check size={12} />}
          </span>
        )}
      </div>
    </article>
  );
}

export default function ViewMessagesPage() {
  const fileInput = useRef<HTMLInputElement>(null);
  const thread = useRef<HTMLDivElement>(null);
  const backButton = useRef<HTMLButtonElement>(null);
  const conversationButtons = useRef(new Map<string, HTMLButtonElement>());
  const mobile = useSyncExternalStore(subscribeToViewport, () => window.matchMedia(mobileQuery).matches, () => false);
  const [summaries, setSummaries] = useState<ConversationSummary[]>([]);
  const [listStatus, setListStatus] = useState<"loading" | "ready" | "error">("loading");
  const [listAttempt, setListAttempt] = useState(0);
  const [history, setHistory] = useState<Record<string, ThreadHistory>>({});
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const [activeTag, setActiveTag] = useState<ConversationTag>("admin");
  const [searchQuery, setSearchQuery] = useState("");
  const [replyMatch, setReplyMatch] = useState<string | null>(null);
  const [selection, setSelection] = useState<Partial<Record<ConversationTag, string>>>({});
  const [mobileConversationId, setMobileConversationId] = useState("");
  const [drafts, setDrafts] = useState<Record<string, ReplyDraft>>({});
  const [sending, setSending] = useState<Partial<Record<string, boolean>>>({});
  const [feedback, setFeedback] = useState<Partial<Record<string, { text: string; error: boolean }>>>({});

  const query = searchQuery.trim().toLowerCase();
  const filtered = summaries.filter((summary) =>
    summary.tag === activeTag && (!query || summary.conversationId === replyMatch || [summary.name, summary.subject, summary.lastMessage]
      .some((value) => value.toLowerCase().includes(query))),
  );
  const selected = filtered.find((summary) => summary.conversationId === selection[activeTag]);
  const active = mobile
    ? summaries.find((summary) => summary.conversationId === mobileConversationId)
    : selected ?? filtered[0];
  const activeId = active?.conversationId;
  const threadHistory = activeId && Object.hasOwn(history, activeId) ? history[activeId] : undefined;
  const messages = threadHistory?.messages;
  const lastMessageId = messages?.at(-1)?.id;
  const messageCount = messages?.length;
  const draft = activeId && Object.hasOwn(drafts, activeId) ? drafts[activeId] : emptyDraft;
  const pending = Boolean(activeId && Object.hasOwn(sending, activeId) && sending[activeId]);
  const notice = activeId && Object.hasOwn(feedback, activeId) ? feedback[activeId] : undefined;

  useEffect(() => {
    let ignore = false;
    messagesApi.list().then(({ threads }) => {
      if (ignore) return;
      setSummaries(threads);
      setListStatus("ready");
    }).catch(() => {
      if (!ignore) setListStatus("error");
    });
    return () => { ignore = true; };
  }, [listAttempt]);

  useEffect(() => {
    if (!activeId) return;
    let ignore = false;
    messagesApi.history(activeId).then(({ messages }) => {
      if (ignore) return;
      setHistory((current) => ({
        ...current,
        [activeId]: { messages: mergeMessages(current[activeId]?.messages ?? [], messages), loaded: true },
      }));
      setHistoryError(null);
      setSummaries((current) => current.map((summary) =>
        summary.conversationId === activeId ? { ...summary, unread: false } : summary,
      ));
    }).catch(() => {
      if (!ignore) setHistoryError(activeId);
    });
    return () => { ignore = true; };
  }, [activeId, historyAttempt]);

  useEffect(() => {
    if (mobile && activeId) backButton.current?.focus();
  }, [activeId, mobile]);

  useEffect(() => {
    if (thread.current) thread.current.scrollTop = thread.current.scrollHeight;
  }, [activeId, lastMessageId, messageCount]);

  function updateDraft(update: Partial<ReplyDraft>) {
    if (!activeId) return;
    setDrafts((current) => ({ ...current, [activeId]: { ...(Object.hasOwn(current, activeId) ? current[activeId] : emptyDraft), ...update } }));
  }

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeId || pending || (!draft.text.trim() && !draft.attachment)) return;

    // Updating the preview must not remove the conversation that matched the search.
    if (query) setReplyMatch(activeId);
    setSending((current) => ({ ...current, [activeId]: true }));
    setFeedback((current) => ({ ...current, [activeId]: undefined }));
    try {
      const sent = await messagesApi.reply(activeId, draft);
      setHistory((current) => ({
        ...current,
        [activeId]: {
          messages: mergeMessages(current[activeId]?.messages ?? [], [sent]),
          loaded: current[activeId]?.loaded ?? false,
        },
      }));
      setSummaries((current) => {
        const summary = current.find((item) => item.conversationId === activeId);
        if (!summary || (summary.timestamp && sent.createdAt && summary.timestamp > sent.createdAt)) return current;
        return [{ ...summary, subject: sent.subject || "Inquiry", lastMessage: sent.text, timestamp: sent.createdAt },
          ...current.filter((item) => item.conversationId !== activeId)];
      });
      setDrafts((current) => ({ ...current, [activeId]: { ...draft, text: "", attachment: null } }));
      setFeedback((current) => ({ ...current, [activeId]: { text: "Reply sent.", error: false } }));
    } catch (error) {
      const text = error instanceof Error && "status" in error && error.status === 413
        ? "The attachment exceeds the 10 MB limit."
        : error instanceof Error && error.message !== "Failed to fetch"
          ? error.message
          : "Unable to send the reply. Try again.";
      setFeedback((current) => ({ ...current, [activeId]: { text, error: true } }));
    } finally {
      setSending((current) => ({ ...current, [activeId]: false }));
    }
  }

  return (
    <AdminSidebarLayout
      pageClassName="messages-page"
      mainClassName="messages-main"
      title="Messages"
      subtitle="Communicate with the Admin and respond to general user inquiries."
    >
      <section className="admin-shell admin-shell--main">
        <section className={`messages-panel${mobile && activeId ? " messages-panel--chat-active" : ""}`}>
          <aside className="messages-list-panel">
            <label className="messages-search">
              <Search size={13} aria-hidden="true" />
              <input type="search" aria-label="Search conversations" placeholder="Search conversations..."
                value={searchQuery} onChange={(event) => { setReplyMatch(null); setSearchQuery(event.target.value); }} />
            </label>

            <div className="messages-tag-row">
              {tags.map((tag) => {
                const unread = summaries.filter((summary) => summary.tag === tag.id && summary.unread).length;
                return (
                  <button key={tag.id} type="button" aria-pressed={activeTag === tag.id}
                    className={`messages-tag${activeTag === tag.id ? " messages-tag--active" : ""}`}
                    onClick={() => setActiveTag(tag.id)}>
                    {tag.label}
                    {unread > 0 && <span className="messages-tag__count">{unread}</span>}
                  </button>
                );
              })}
            </div>

            <div className="messages-conversation-list">
              {filtered.map((summary) => {
                const id = summary.conversationId;
                return (
                  <button key={id} type="button" aria-current={activeId === id ? "true" : undefined}
                    className={`messages-conversation${activeId === id ? " messages-conversation--active" : ""}${summary.unread ? " messages-conversation--unread" : ""}`}
                    ref={(element) => {
                      if (element) conversationButtons.current.set(id, element);
                      else conversationButtons.current.delete(id);
                    }}
                    onClick={() => {
                      setSelection((current) => ({ ...current, [activeTag]: id }));
                      setMobileConversationId(id);
                    }}>
                    <span className="messages-conversation__avatar" aria-hidden="true">{initials(summary.name)}</span>
                    <span className="messages-conversation__meta">
                      <span className="messages-conversation__top">
                        <strong title={summary.name}>{summary.name}</strong>
                        {summary.timestamp && <time dateTime={summary.timestamp}>{summaryDate.format(new Date(summary.timestamp))}</time>}
                      </span>
                      <span className="messages-conversation__subject" title={summary.subject}>{summary.subject}</span>
                      <span className="messages-conversation__preview">{summary.lastMessage || "Attachment"}</span>
                    </span>
                    {summary.unread && <span className="messages-conversation__unread" aria-label="Unread" />}
                  </button>
                );
              })}
              {listStatus === "loading" && <p className="messages-empty" role="status">Loading conversations…</p>}
              {listStatus === "error" && (
                <p className="messages-empty" role="alert">Could not load conversations. <button type="button" onClick={() => {
                  setListStatus("loading");
                  setListAttempt((current) => current + 1);
                }}>Retry</button></p>
              )}
              {listStatus === "ready" && filtered.length === 0 && <p className="messages-empty">No conversations match this filter.</p>}
            </div>
          </aside>

          <section className="messages-chat-panel" aria-label="Conversation thread">
            {!active && <p className="messages-empty">Select a conversation to view messages.</p>}
            {active && (
              <>
                <header className="messages-chat-header">
                  <div className="messages-chat-header__identity">
                    <button ref={backButton} type="button" className="messages-back-btn" aria-label="Back to conversation list" onClick={() => {
                      setMobileConversationId("");
                      window.requestAnimationFrame(() => conversationButtons.current.get(active.conversationId)?.focus());
                    }}><ArrowLeft size={16} /></button>
                    <span className="messages-chat-header__avatar" aria-hidden="true">{initials(active.name)}</span>
                    <div>
                      <p className="messages-chat-header__name">{active.name}</p>
                      <p className="messages-chat-header__status">{tags.find((tag) => tag.id === active.tag)?.label}</p>
                    </div>
                  </div>
                </header>

                <div ref={thread} className="messages-thread">
                  {messages?.map((message) => <MessageBubble key={message.id} message={message} />)}
                  {historyError === activeId ? (
                    <p className="messages-empty" role="alert">Could not load this conversation. <button type="button" onClick={() => {
                      setHistoryError(null);
                      setHistoryAttempt((current) => current + 1);
                    }}>Retry</button></p>
                  ) : !threadHistory?.loaded ? <p className="messages-empty" role="status">Loading messages…</p>
                    : messages?.length === 0 && <p className="messages-empty">No messages yet.</p>}
                </div>

                {notice && <p className={`messages-notification${notice.error ? " messages-notification--error" : ""}`}
                  role={notice.error ? "alert" : "status"}>{notice.text}</p>}

                <form className="messages-composer" onSubmit={sendReply}>
                  <button type="button" className="messages-icon-btn" aria-label="Attach file" disabled={pending}
                    onClick={() => fileInput.current?.click()}><Paperclip size={14} /></button>
                  <div className="messages-compose-fields">
                    <input type="text" className="messages-compose-fields__subject" aria-label="Subject" placeholder="Subject"
                      maxLength={255} value={draft.subject} disabled={pending} onChange={(event) => updateDraft({ subject: event.target.value })} />
                    <input type="text" className="messages-compose-fields__body" aria-label="Message" placeholder="Type your message..."
                      value={draft.text} disabled={pending} onChange={(event) => updateDraft({ text: event.target.value })} />
                    {draft.attachment && (
                      <div className="messages-attachment-list">
                        <span>{draft.attachment.name}</span>
                        <button type="button" aria-label="Remove attachment" disabled={pending} onClick={() => updateDraft({ attachment: null })}>
                          <X size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                  <button type="submit" className="messages-send-btn" aria-label={pending ? "Sending message" : "Send message"}
                    disabled={pending || (!draft.text.trim() && !draft.attachment)}><SendHorizontal size={14} /></button>
                  <input ref={fileInput} type="file" className="messages-hidden-input" disabled={pending} onChange={(event) => {
                    const attachment = event.target.files?.[0];
                    if (attachment) updateDraft({ attachment });
                    event.target.value = "";
                  }} />
                </form>
              </>
            )}
          </section>
        </section>
      </section>
    </AdminSidebarLayout>
  );
}
