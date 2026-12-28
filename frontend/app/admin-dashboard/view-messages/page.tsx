"use client";

import { ArrowLeft, Check, CheckCheck, Paperclip, Search, SendHorizontal, X } from "lucide-react";
import { useEffect, useRef, useState, useSyncExternalStore, type FormEvent } from "react";
import { messagesApi, type ChatMessage, type ConversationSummary, type ConversationTag, type ReplyDraft } from "../../lib/messages-api";
import AdminTypewriterLoader from "../../lib/admin-loader/AdminTypewriterLoader";
import AdminSidebarLayout from "../components/AdminSidebarLayout";
import { attachmentUrl, mergeMessages } from "./message-history";
import "./view-messages.css";
import "../admin-dashboard.css";

type InboxScope = ConversationTag | "all";
const tags: { id: InboxScope; label: string }[] = [
  { id: "all", label: "All" },
  { id: "admin", label: "Admin" },
  { id: "organization", label: "Organization" },
  { id: "users", label: "Users" },
];
const noSubject = "(No subject)";
const replyPrefix = "Re: ";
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

function createReplyDraft(subject: ConversationSummary["subject"]): ReplyDraft {
  const topic = subject?.replace(/^(?:\s*re\s*:\s*)+/i, "").trim() || noSubject;
  // Leave room for the reply prefix within the stored subject's length limit.
  const shortened = topic.slice(0, 255 - replyPrefix.length).replace(/[\uD800-\uDBFF]$/u, "").trimEnd();
  return { subject: replyPrefix + shortened, text: "", attachment: null };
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
  const inFlightReplies = useRef(new Set<string>());
  const mobile = useSyncExternalStore(subscribeToViewport, () => window.matchMedia(mobileQuery).matches, () => false);
  const [summaries, setSummaries] = useState<ConversationSummary[]>([]);
  const [listStatus, setListStatus] = useState<"loading" | "ready" | "error">("loading");
  const [listAttempt, setListAttempt] = useState(0);
  const [history, setHistory] = useState<Record<string, ThreadHistory>>({});
  const [historyError, setHistoryError] = useState<string | null>(null);
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const [activeTag, setActiveTag] = useState<InboxScope>("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [replyMatch, setReplyMatch] = useState<string | null>(null);
  const [selection, setSelection] = useState<Partial<Record<InboxScope, string>>>({});
  const [mobileConversationId, setMobileConversationId] = useState("");
  const [drafts, setDrafts] = useState<Record<string, ReplyDraft>>({});
  const [sending, setSending] = useState<Partial<Record<string, boolean>>>({});
  const [feedback, setFeedback] = useState<Partial<Record<string, { text: string; error: boolean }>>>({});

  const query = searchQuery.trim().toLowerCase();
  const filtered = summaries.filter((summary) =>
    (activeTag === "all" || summary.tag === activeTag) && (!query || summary.conversationId === replyMatch || [summary.name, summary.subject ?? noSubject, summary.lastMessage]
      .some((value) => value.toLowerCase().includes(query))),
  );
  const scope = tags.find(tag => tag.id === activeTag)?.label;
  const emptyMessage = !summaries.length ? "Your inbox is empty."
    : query ? "No conversations match your search in " + scope + "."
    : "No conversations in " + scope + ".";
  const selected = filtered.find((summary) => summary.conversationId === selection[activeTag]);
  const active = mobile
    ? filtered.find((summary) => summary.conversationId === mobileConversationId)
    : selected ?? filtered[0];
  const activeId = active?.conversationId;
  const threadHistory = activeId && Object.hasOwn(history, activeId) ? history[activeId] : undefined;
  const messages = threadHistory?.messages;
  const lastMessageId = messages?.at(-1)?.id;
  const messageCount = messages?.length;
  const freshDraft = createReplyDraft(active?.subject ?? null);
  const draft = activeId && Object.hasOwn(drafts, activeId) ? drafts[activeId] : freshDraft;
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
    setDrafts((current) => ({ ...current, [activeId]: { ...(Object.hasOwn(current, activeId) ? current[activeId] : freshDraft), ...update } }));
  }

  async function sendReply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeId || inFlightReplies.current.has(activeId) || (!draft.text.trim() && !draft.attachment)) return;

    inFlightReplies.current.add(activeId);
    setSelection((current) => ({ ...current, [activeTag]: activeId }));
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
        return [{ ...summary, subject: sent.subject, lastMessage: sent.text, timestamp: sent.createdAt },
          ...current.filter((item) => item.conversationId !== activeId)];
      });
      setDrafts((current) => {
        const next = { ...current };
        delete next[activeId];
        return next;
      });
      setFeedback((current) => ({ ...current, [activeId]: { text: "Reply sent.", error: false } }));
    } catch (error) {
      const text = error instanceof Error && "status" in error && error.status === 413
        ? "The attachment exceeds the 10 MB limit."
        : error instanceof Error && error.message !== "Failed to fetch"
          ? error.message
          : "Unable to send the reply. Try again.";
      setFeedback((current) => ({ ...current, [activeId]: { text, error: true } }));
    } finally {
      inFlightReplies.current.delete(activeId);
      setSending((current) => ({ ...current, [activeId]: false }));
    }
  }

  return (
    <AdminSidebarLayout
      pageClassName="messages-page"
      mainClassName="messages-main"
      title="Messages"
      subtitle="Read and reply to conversations across all inboxes."
    >
      <div className="messages-workspace">
        <section className={`messages-panel${mobile && activeId ? " messages-panel--chat-active" : ""}`}>
          <aside className="messages-list-panel">
            <label className="messages-search">
              <Search size={13} aria-hidden="true" />
              <input type="search" aria-label="Search conversations" placeholder="Search conversations..."
                value={searchQuery} onChange={(event) => { setMobileConversationId(""); setReplyMatch(null); setSearchQuery(event.target.value); }} />
            </label>

            <div className="messages-tag-row" role="group" aria-label="Conversation scope">
              {tags.map((tag) => {
                const unread = summaries.filter((summary) => (tag.id === "all" || summary.tag === tag.id) && summary.unread).length;
                return (
                  <button key={tag.id} type="button" aria-pressed={activeTag === tag.id}
                    className={`messages-tag${activeTag === tag.id ? " messages-tag--active" : ""}`}
                    onClick={() => { setMobileConversationId(""); setActiveTag(tag.id); }}>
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
                    onFocus={({ currentTarget }) => {
                      if (currentTarget.matches(":focus-visible")) {
                        currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
                      }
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
                      <span className="messages-conversation__subject" title={summary.subject ?? noSubject}>{summary.subject ?? noSubject}</span>
                      <span className="messages-conversation__preview">{summary.lastMessage || "Attachment"}</span>
                    </span>
                    {summary.unread && <span className="messages-conversation__unread" aria-label="Unread" />}
                  </button>
                );
              })}
              {listStatus === "loading" && <AdminTypewriterLoader label="Loading conversations..." />}
              {listStatus === "error" && (
                <p className="messages-empty" role="alert">Could not load conversations. <button type="button" onClick={() => {
                  setListStatus("loading");
                  setListAttempt((current) => current + 1);
                }}>Retry</button></p>
              )}
              {listStatus === "ready" && filtered.length === 0 && (
                <div className="messages-empty" role="status">
                  <p>{emptyMessage}</p>
                  {summaries.length > 0 && <button type="button" onClick={() => {
                    setActiveTag("all");
                    setSearchQuery("");
                    setReplyMatch(null);
                  }}>Show all conversations</button>}
                </div>
              )}
            </div>
          </aside>

          <section className="messages-chat-panel" aria-label="Conversation thread">
            {!active && listStatus === "ready" && <p className="messages-empty">
              {filtered.length ? "Select a conversation to view messages." : summaries.length
                ? "Change the inbox or search to see messages." : "New conversations will appear here."}
            </p>}
            {active && (
              <>
                <header className="messages-chat-header">
                  <div className="messages-chat-header__identity">
                    <button ref={backButton} type="button" className="messages-back-btn" aria-label="Back to conversation list" onClick={() => {
                      setMobileConversationId("");
                      window.requestAnimationFrame(() => conversationButtons.current.get(active.conversationId)?.focus());
                    }}><ArrowLeft size={16} /></button>
                    <span className="messages-chat-header__avatar" aria-hidden="true">{initials(active.name)}</span>
                    <div className="messages-chat-header__details">
                      <h2 className="messages-chat-header__subject" title={active.subject ?? noSubject}>{active.subject ?? noSubject}</h2>
                      <p className="messages-chat-header__contact">{active.name} · {tags.find((tag) => tag.id === active.tag)?.label}</p>
                    </div>
                  </div>
                </header>

                <div ref={thread} className="messages-thread" role="region" aria-label="Message history" tabIndex={0}>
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

                <form key={activeId} className="messages-composer" onSubmit={sendReply}>
                  <div className="messages-compose-fields">
                    <label className="messages-compose-fields__subject">
                      Subject
                      <input type="text" maxLength={255} value={draft.subject} readOnly={pending} onChange={(event) => updateDraft({ subject: event.target.value })} />
                    </label>
                    <input type="text" className="messages-compose-fields__body" aria-label="Message" placeholder="Type your message..."
                      value={draft.text} readOnly={pending} onChange={(event) => updateDraft({ text: event.target.value })} />
                    {draft.attachment && (
                      <div className="messages-attachment-list">
                        <span title={draft.attachment.name}>{draft.attachment.name}</span>
                        <button type="button" aria-label="Remove attachment" disabled={pending} onClick={() => updateDraft({ attachment: null })}>
                          <X size={14} />
                        </button>
                      </div>
                    )}
                  </div>
                  <button type="button" className="messages-icon-btn" aria-label="Attach file" disabled={pending}
                    onClick={() => fileInput.current?.click()}><Paperclip size={16} aria-hidden="true" /></button>
                  <button type="submit" className="messages-send-btn" aria-label={pending ? "Sending message" : "Send message"}
                    aria-disabled={pending || (!draft.text.trim() && !draft.attachment)}>
                    <SendHorizontal size={16} aria-hidden="true" />
                    {pending ? "Sending…" : "Send"}
                  </button>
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
      </div>
    </AdminSidebarLayout>
  );
}
