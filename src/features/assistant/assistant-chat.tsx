"use client";

import { useRef, useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { ConfirmButton } from "@/components/kit/sheet";
import { Icon } from "@/components/ui/icon";
import { REASONING_EFFORTS } from "@/lib/assistant/config";
import type {
  AssistantApprovalView,
  AssistantConversationSummaryView,
  AssistantMessageView,
  AssistantSettingsView,
  AssistantToolEventView,
} from "./types";
import styles from "./assistant.module.css";

interface StreamEvent {
  type: "meta" | "status" | "tool" | "approval" | "delta" | "done" | "error";
  message?: string;
  text?: string;
  conversationId?: string;
  model?: string;
  name?: string;
  status?: string;
  summary?: string;
  approvalId?: string;
  operation?: string;
  method?: string;
  path?: string;
  query?: Record<string, string | string[]>;
  body?: unknown;
}

const SUGGESTIONS = [
  "Where did I spend the most this month?",
  "How are my budgets doing right now?",
  "Compare my income and expenses this year.",
  "Which subscriptions cost me the most per year?",
];

const DID = {
  read: "Looked at",
  approved: "Changed",
  denied: "Skipped",
  error: "Failed:",
} as const;

function toolLabel({ name, status }: AssistantToolEventView): string {
  return `${DID[status]} ${name.replace(/^firefly_/, "").replaceAll("_", " ")}`;
}

function parseEvents(buffer: string): { events: StreamEvent[]; rest: string } {
  const blocks = buffer.split("\n\n");
  const rest = blocks.pop() ?? "";
  const events: StreamEvent[] = [];
  for (const block of blocks) {
    const line = block
      .split("\n")
      .find((candidate) => candidate.startsWith("data: "));
    if (!line) continue;
    try {
      events.push(JSON.parse(line.slice(6)) as StreamEvent);
    } catch {
      // Ignore a malformed provider frame.
    }
  }
  return { events, rest };
}

export function AssistantChat({
  initialSettings,
  initialConversations,
}: {
  initialSettings: AssistantSettingsView;
  initialConversations: AssistantConversationSummaryView[];
}) {
  const [conversations, setConversations] = useState(initialConversations);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<AssistantMessageView[]>([]);
  const [draft, setDraft] = useState("");
  const [reasoning, setReasoning] = useState(initialSettings.reasoningEffort);
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [approval, setApproval] = useState<AssistantApprovalView | null>(null);
  const [toolEvents, setToolEvents] = useState<AssistantToolEventView[]>([]);
  const abortRef = useRef<AbortController | null>(null);
  const localMessageSeq = useRef(0);
  const assistantTextRef = useRef("");

  const refreshConversations = async () => {
    const response = await fetch("/api/assistant/conversations", {
      cache: "no-store",
    });
    if (!response.ok) return;
    const payload = (await response.json()) as {
      conversations?: AssistantConversationSummaryView[];
    };
    if (payload.conversations) setConversations(payload.conversations);
  };

  const loadConversation = async (id: string) => {
    setError(null);
    setApproval(null);
    setToolEvents([]);
    const response = await fetch(`/api/assistant/conversations/${id}`, {
      cache: "no-store",
    });
    const payload = (await response.json()) as {
      conversation?: {
        id: string;
        messages: AssistantMessageView[];
      };
      error?: string;
    };
    if (!response.ok || !payload.conversation) {
      setError(payload.error ?? "Conversation could not be loaded.");
      return;
    }
    setActiveId(id);
    setMessages(payload.conversation.messages);
  };

  const newChat = () => {
    abortRef.current?.abort();
    setActiveId(null);
    setMessages([]);
    setDraft("");
    setError(null);
    setApproval(null);
    setToolEvents([]);
    setStatus(null);
  };

  const deleteConversation = async (id: string) => {
    const response = await fetch(`/api/assistant/conversations/${id}`, {
      method: "DELETE",
    });
    if (!response.ok) {
      setError("Conversation could not be deleted.");
      return;
    }
    if (activeId === id) newChat();
    setConversations((current) => current.filter((item) => item.id !== id));
  };

  const send = async (message: string) => {
    const text = message.trim();
    if (!text || busy) return;
    setBusy(true);
    setError(null);
    setStatus("Sending…");
    setApproval(null);
    setToolEvents([]);
    setDraft("");
    let conversationId = activeId;
    const localUser: AssistantMessageView = {
      id: `local-user-${++localMessageSeq.current}`,
      role: "user",
      content: text,
      createdAt: new Date().toISOString(),
      toolEvents: [],
    };
    setMessages((current) => [...current, localUser]);
    const controller = new AbortController();
    abortRef.current = controller;
    try {
      const response = await fetch("/api/assistant/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          message: text,
          conversationId,
          reasoningEffort: reasoning,
        }),
        signal: controller.signal,
      });
      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as {
          error?: string;
        } | null;
        throw new Error(payload?.error ?? "The assistant request failed.");
      }
      if (!response.body) throw new Error("The assistant returned no stream.");
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";
      assistantTextRef.current = "";
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const parsed = parseEvents(buffer);
        buffer = parsed.rest;
        for (const event of parsed.events) {
          if (event.type === "meta" && event.conversationId) {
            conversationId = event.conversationId;
            setActiveId(event.conversationId);
          } else if (event.type === "status" && event.message) {
            setStatus(event.message);
          } else if (event.type === "tool" && event.name) {
            setToolEvents((current) => [
              ...current,
              {
                name: event.name!,
                status:
                  event.status === "approved"
                    ? "approved"
                    : event.status === "denied"
                      ? "denied"
                      : event.status === "error"
                        ? "error"
                        : "read",
                summary: event.summary,
              },
            ]);
          } else if (event.type === "approval" && event.approvalId) {
            setApproval({
              approvalId: event.approvalId,
              operation: event.operation ?? "",
              method: event.method ?? "",
              path: event.path ?? "",
              query: event.query,
              body: event.body,
              summary: event.summary ?? "Write operation",
            });
            setStatus("Waiting for approval…");
          } else if (event.type === "delta" && event.text) {
            assistantTextRef.current += event.text;
            setMessages((current) => {
              const withoutDraft = current.filter(
                (item) => item.id !== "local-assistant",
              );
              return [
                ...withoutDraft,
                {
                  id: "local-assistant",
                  role: "assistant",
                  content: assistantTextRef.current,
                  createdAt: new Date().toISOString(),
                  toolEvents: [],
                },
              ];
            });
          } else if (event.type === "done") {
            setStatus(null);
            setApproval(null);
          } else if (event.type === "error") {
            setError(event.message ?? "The assistant request failed.");
            setApproval(null);
          }
        }
      }
      if (conversationId) {
        await loadConversation(conversationId);
      }
      await refreshConversations();
    } catch (caught) {
      if (!controller.signal.aborted) {
        setError(
          caught instanceof Error
            ? caught.message
            : "The assistant request failed.",
        );
      }
    } finally {
      setBusy(false);
      setStatus(null);
      abortRef.current = null;
    }
  };

  const decide = async (approve: boolean) => {
    if (!approval || !activeId) return;
    const response = await fetch("/api/assistant/approve", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        approvalId: approval.approvalId,
        conversationId: activeId,
        decision: approve ? "approve" : "deny",
      }),
    });
    if (!response.ok) {
      const payload = (await response.json().catch(() => null)) as {
        error?: string;
      } | null;
      setError(payload?.error ?? "Approval could not be recorded.");
      return;
    }
    setApproval(null);
    setStatus(approve ? "Applying approved action..." : "Skipping action…");
  };

  return (
    <div className={styles.assistantLayout}>
      <aside className={styles.conversationSidebar} aria-label="Conversations">
        <div className={styles.sidebarHeader}>
          <strong>Chats</strong>
          <button
            className="k-btn k-btn--sm"
            type="button"
            onClick={newChat}
            disabled={activeId === null && messages.length === 0}
          >
            <Icon name="plus" size={16} />
            New chat
          </button>
        </div>
        {conversations.length === 0 ? (
          <p className="k-hint">Your chats are kept here.</p>
        ) : (
          <ul className={styles.conversationList}>
            {conversations.map((conversation) => (
              <li key={conversation.id}>
                <button
                  type="button"
                  className={styles.conversationButton}
                  data-active={conversation.id === activeId || undefined}
                  onClick={() => void loadConversation(conversation.id)}
                >
                  <span>{conversation.title}</span>
                </button>
                <ConfirmButton
                  label="Delete"
                  title={`Delete “${conversation.title}”?`}
                  confirmLabel="Delete chat"
                  className="k-btn k-btn--ghost k-btn--sm"
                  onConfirm={() => deleteConversation(conversation.id)}
                >
                  <p>This cannot be undone.</p>
                </ConfirmButton>
              </li>
            ))}
          </ul>
        )}
        <p className={styles.sidebarNote}>
          Deleted by themselves after {initialSettings.historyRetentionDays}{" "}
          days.
        </p>
      </aside>

      <section className={styles.chatPanel} aria-label="Assistant chat">
        <div className={styles.transcript}>
          {messages.length === 0 ? (
            <div className={styles.welcome}>
              <h2>What do you want to know?</h2>
              <p>
                {initialSettings.writeToolsEnabled
                  ? "It can look at everything in your books, and asks before it changes anything."
                  : "It can look at everything in your books, but not change it."}
              </p>
              <div className={styles.suggestions}>
                {[
                  ...SUGGESTIONS,
                  ...(initialSettings.writeToolsEnabled
                    ? ["Create a savings goal for a holiday."]
                    : []),
                ].map((suggestion) => (
                  <button
                    type="button"
                    key={suggestion}
                    className={styles.suggestion}
                    onClick={() => void send(suggestion)}
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            messages.map((message) => (
              <article
                key={message.id}
                className={styles.message}
                data-role={message.role}
              >
                <small>{message.role === "user" ? "You" : "Assistant"}</small>
                {message.role === "assistant" ? (
                  <div className={styles.markdown}>
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>
                      {message.content}
                    </ReactMarkdown>
                  </div>
                ) : (
                  <p>{message.content}</p>
                )}
                {message.toolEvents.length > 0 ? (
                  <ul className={styles.toolList}>
                    {message.toolEvents.map((event, index) => (
                      <li key={`${event.name}-${index}`}>
                        {toolLabel(event)}
                        {event.summary ? ` — ${event.summary}` : ""}
                      </li>
                    ))}
                  </ul>
                ) : null}
              </article>
            ))
          )}

          {toolEvents.length > 0 ? (
            <div className={styles.liveTools} aria-live="polite">
              {toolEvents.map((event, index) => (
                <span key={`${event.name}-${index}`}>{toolLabel(event)}</span>
              ))}
            </div>
          ) : null}

          {approval ? (
            <div className={styles.approvalCard} role="alert">
              <h3>Make this change?</h3>
              <p>{approval.summary}</p>
              <details>
                <summary>Show details</summary>
                <pre>
                  {JSON.stringify(
                    {
                      request: `${approval.method} ${approval.path}`,
                      query: approval.query,
                      body: approval.body,
                    },
                    null,
                    2,
                  )}
                </pre>
              </details>
              <div className="k-actions">
                <button
                  className="k-btn k-btn--primary"
                  type="button"
                  onClick={() => void decide(true)}
                >
                  Yes, do it
                </button>
                <button
                  className="k-btn"
                  type="button"
                  onClick={() => void decide(false)}
                >
                  No
                </button>
              </div>
            </div>
          ) : null}

          {status ? <p className={styles.statusLine}>{status}</p> : null}
          {error ? (
            <p className="k-error" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <form
          className={styles.composer}
          onSubmit={(event) => {
            event.preventDefault();
            void send(draft);
          }}
        >
          <label className="k-sr" htmlFor="assistant-message">
            Message
          </label>
          <textarea
            id="assistant-message"
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (
                event.key !== "Enter" ||
                event.shiftKey ||
                event.nativeEvent.isComposing
              )
                return;
              const coarsePointer =
                window.matchMedia("(pointer: coarse)").matches;
              if (coarsePointer) return;
              event.preventDefault();
              void send(draft);
            }}
            placeholder="Ask about your money"
            rows={2}
            maxLength={8000}
            disabled={busy}
          />
          <div className={styles.composerFooter}>
            <label className={styles.reasoningLabel}>
              Thinking
              <select
                className="k-input"
                value={reasoning}
                onChange={(event) =>
                  setReasoning(
                    event.target
                      .value as AssistantSettingsView["reasoningEffort"],
                  )
                }
                disabled={busy}
              >
                {REASONING_EFFORTS.map((effort) => (
                  <option key={effort} value={effort}>
                    {effort}
                  </option>
                ))}
              </select>
            </label>
            {busy ? (
              <button
                className="k-btn"
                type="button"
                onClick={() => {
                  abortRef.current?.abort();
                  setStatus("Stopped.");
                }}
              >
                Stop
              </button>
            ) : (
              <button
                className="k-btn k-btn--primary"
                type="submit"
                disabled={!draft.trim()}
              >
                Send
              </button>
            )}
          </div>
        </form>
      </section>
    </div>
  );
}
