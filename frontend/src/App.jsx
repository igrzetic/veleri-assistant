import { useState, useEffect, useRef } from "react";
import ReactMarkdown from "react-markdown";
import { CircleAlert, RotateCw, Moon, Sun, Monitor, Search, Ellipsis, Pencil, Trash2, PanelLeftClose, PanelLeftOpen, ArrowUp, Plus, X, FileText, Bot } from "lucide-react";

import { loadChats, saveChat, deleteChat, normalizeSearch } from "./history";
import SidebarResize from "./SidebarResize";
import Viewer from "./DocumentViewer";
import "./viewer.css";
import { documentUrl, previewDocument } from "./previewDocument";
import Picker from "./Picker";
import ModelPicker from "./ModelPicker";
import HealthStatus from "./HealthStatus";
import { bounceDots, reveal } from "./motion";
import "./App.css";

const API_URL = import.meta.env.VITE_API_URL || "http://127.0.0.1:8000";

function useDailyUsage(isLoading) {
  const [usage, setUsage] = useState(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    let timer;
    async function refresh() {
      let delay = 60000;
      try {
        const response = await fetch(`${API_URL}/usage`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error();
        const data = await response.json();
        if (controller.signal.aborted) return;
        setUsage(data);
        setUnavailable(false);
        const untilReset = Date.parse(data.reset_at) - Date.now();
        if (untilReset > 0) delay = Math.min(delay, untilReset + 250);
      } catch {
        if (controller.signal.aborted) return;
        setUnavailable(true);
      }
      timer = setTimeout(refresh, delay);
    }
    refresh();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [isLoading]);

  return { usage, setUsage, unavailable };
}

function DailyUsage({ usage, unavailable, resetTime }) {
  const [open, setOpen] = useState(false);
  if (!usage) {
    return <div className="usage">{unavailable ? "Usage unavailable" : "Loading…"}</div>;
  }

  const used = usage.exhausted ? usage.limit : usage.neurons;
  const verified = usage.exhausted || usage.source === "cloudflare";
  const percent = Math.floor(100 * used / usage.limit);
  const summary = verified ? `${percent}%` : "Unverified";
  const source = usage.source === "cloudflare" ? "Cloudflare neurons"
    : usage.exhausted && usage.neurons < usage.limit ? "Quota confirmed by Cloudflare"
    : usage.source === "pending" ? "Analytics syncing"
    : usage.incomplete ? "Partial local totals" : "Local usage only";

  return (
    <section className="usage" data-full={usage.exhausted}
      onPointerEnter={(event) => {
        if (event.pointerType === "mouse") setOpen(true);
      }}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse") setOpen(false);
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") setOpen(false);
      }}>
      <button className="usage-summary" aria-expanded={open} aria-controls="usage-details"
        onBlur={() => setOpen(false)}
        onClick={(event) => {
          event.currentTarget.focus();
          setOpen(event.nativeEvent.pointerType === "mouse" || !open);
        }}>
        <span className="usage-heading">
          <strong>Daily usage</strong>
          <span>{unavailable ? "Offline" : summary}</span>
        </span>
        {verified && <span className="usage-track" aria-hidden="true">
          <span style={{ width: `${100 * used / usage.limit}%` }} />
        </span>}
      </button>
      <div id="usage-details" hidden={!open}>
        <strong>{usage.exhausted ? "Daily limit reached" : "Daily usage"}</strong>
        {!verified && <div>Account quota could not be confirmed.</div>}
        <div>{used.toLocaleString(undefined, { maximumFractionDigits: 2 })} / {usage.limit.toLocaleString()} neurons{!verified && " recorded locally"}</div>
        <div>{usage.tokens.toLocaleString()} local tokens</div>
        <div className="usage-reset">Resets {resetTime}</div>
        <div className="usage-note">{unavailable ? "Last known usage" : source}</div>
      </div>
    </section>
  );
}

function positionChatMenu(event) {
  const button = event.currentTarget;
  const menu = button.popoverTargetElement;
  const rect = button.getBoundingClientRect();
  const below = window.innerHeight - rect.bottom;
  const above = rect.top > below;
  menu.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - 288))}px`;
  menu.style.top = above ? "auto" : `${rect.bottom + 10}px`;
  menu.style.bottom = above ? `${window.innerHeight - rect.top + 10}px` : "auto";
  menu.style.maxHeight = `${Math.max(rect.top, below) - 20}px`;
}

function chatTitle(chat) {
  return chat.title || chat.messages[0]?.content || chat.attachments[0]?.name || "New chat";
}

function highlightedTitle(title, query) {
  if (!query) return title;
  const text = title.normalize("NFC");
  const folded = normalizeSearch(text);
  // Map folded offsets back to the original letters, including accented text.
  const offsets = [];
  let end = 0;
  for (const letter of text) {
    for (let i = 0; i < normalizeSearch(letter).length; i++) offsets.push(end);
    end += letter.length;
  }
  offsets.push(end);
  const parts = [];
  let start = 0;
  for (let match = folded.indexOf(query); match >= 0; match = folded.indexOf(query, start)) {
    parts.push(text.slice(offsets[start], offsets[match]));
    start = match + query.length;
    parts.push(<mark key={match}>{text.slice(offsets[match], offsets[start])}</mark>);
  }
  parts.push(text.slice(offsets[start]));
  return parts;
}

function Notification({ connection, message, retrying, onRetry, onDismiss }) {
  const text = connection ? "Could not connect to the backend." : message;
  const [last, setLast] = useState(null);
  if (text && (text !== last?.text || connection !== last.connection)) {
    setLast({ text, connection });
  }
  if (!last) return null;

  return (
    <aside className="notice-card" aria-label="Notification" inert={!text} data-visible={Boolean(text)}>
      <CircleAlert size={19} aria-hidden="true" />
      <div>
        <p role="alert">{last.text}</p>
        {last.connection && (
          <button type="button" className="notice-retry" disabled={retrying} aria-busy={retrying} onClick={onRetry}>
            <RotateCw size={14} /> {retrying ? "Connecting…" : "Retry connection"}
          </button>
        )}
      </div>
      <button type="button" className="notice-close" aria-label="Dismiss notification" onClick={onDismiss}>
        <X size={16} />
      </button>
    </aside>
  );
}

function App() {
  const [theme, setTheme] = useState(() => {
    try {
      const saved = localStorage.getItem("veleri-theme");
      return saved === "light" || saved === "dark" ? saved : "system";
    } catch {
      return "system";
    }
  });
  const [systemDark, setSystemDark] = useState(() =>
    window.matchMedia("(prefers-color-scheme: dark)").matches
  );
  useEffect(() => {
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const update = () => setSystemDark(media.matches);
    media.addEventListener("change", update);
    update();
    return () => media.removeEventListener("change", update);
  }, []);

  const dark = theme === "system" ? systemDark : theme === "dark";
  const ThemeIcon = theme === "system" ? Monitor : dark ? Moon : Sun;

  function changeTheme(value) {
    setTheme(value);
    try {
      localStorage.setItem("veleri-theme", value);
    } catch {
      // Keep the session preference when storage is disabled.
    }
  }

  const [sidebarOpen, setSidebarOpen] = useState(true);
  const sidebarLabel = sidebarOpen ? "Close sidebar" : "Open sidebar";
  const [projectDocs, setProjectDocs] = useState(new Map());
  const [models, setModels] = useState({});
  const [controls, setControls] = useState({});
  const [levels, setLevels] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem("veleri-model-levels")) || {};
    } catch {
      return {};
    }
  });
  const [selectedModel, setSelectedModel] = useState("");
  const reasoning = (controls[selectedModel] ?? (selectedModel.startsWith("@cf/openai/gpt-oss-") ? "reasoning" : "detail")) === "reasoning";
  const level = levels[selectedModel] ?? (reasoning ? "low" : "medium");

  function setLevel(value) {
    const next = { ...levels, [selectedModel]: value };
    setLevels(next);
    try {
      localStorage.setItem("veleri-model-levels", JSON.stringify(next));
    } catch {
      // Keep session preferences if browser storage is unavailable.
    }
  }

  const [attachments, setAttachments] = useState([]);
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef(null);

  const [chats, setChats] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [search, setSearch] = useState("");
  const [storageError, setStorageError] = useState("");
  const query = normalizeSearch(search.trim());
  const results = query
    ? chats.filter((chat) => normalizeSearch(chatTitle(chat)).includes(query) || chat.messages.some((message) =>
        normalizeSearch(message.content).includes(query)))
    : chats;

  useEffect(() => {
    let cancelled = false;
    loadChats().then((saved) => {
      if (cancelled) return;
      setChats((current) => [
        ...current,
        ...saved.filter((chat) => !current.some((item) => item.id === chat.id))
          .sort((a, b) => b.updated - a.updated),
      ]);
    }).catch(() => {
      if (!cancelled) setStorageError("Could not load local history.");
    });
    return () => { cancelled = true; };
  }, []);

  const [shimmerId, setShimmerId] = useState(null);
  useEffect(() => {
    if (!shimmerId) return;
    const timer = setTimeout(() => setShimmerId(null), 800);
    return () => clearTimeout(timer);
  }, [shimmerId]);

  function remember(changes) {
    const previous = chats.find((item) => item.id === changes.id);
    const chat = { ...previous, ...changes };
    if (!previous || (!previous.messages.length && chat.messages.length)) setShimmerId(chat.id);
    setChats((previous) => [chat, ...previous.filter((item) => item.id !== chat.id)]);
    saveChat(chat).catch(() => setStorageError("Could not save chat on this device."));
  }

  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");

  const [isLoading, setIsLoading] = useState(false);
  const { usage, setUsage, unavailable } = useDailyUsage(isLoading);
  const resetTime = usage && new Date(usage.reset_at).toLocaleString(undefined, {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit",
  });
  const limitNotice = usage?.exhausted ? `Daily limit reached. Sending resumes ${resetTime}.` : "";
  const [configurationAttempt, retryConfiguration] = useState(0);
  const [noticeHidden, setNoticeHidden] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [connectionError, setConnectionError] = useState(false);
  const [error, setError] = useState("");

  const messagesEndRef = useRef(null);
  const pending = useRef(false);

  useEffect(() => {
    const controller = new AbortController();
    async function loadConfiguration() {
      try {
        const response = await fetch(`${API_URL}/models`, { signal: AbortSignal.any([controller.signal, AbortSignal.timeout(10000)]) });

        if (!response.ok) {
          throw new Error("Failed to load configuration.");
        }

        const data = await response.json();

        if (controller.signal.aborted) return;
        setConnectionError(false);
        setModels(data.models);
        setProjectDocs(new Map((data.documents ?? []).map((id) => [id, {
          name: `${id}.pdf`,
          url: `${API_URL}/documents/${encodeURIComponent(id)}`,
        }])));
        setControls(data.controls ?? {});
        setSelectedModel(data.default);
      } catch {
        if (controller.signal.aborted) return;
        setConnectionError(true);
      } finally {
        if (!controller.signal.aborted) setRetrying(false);
      }
    }

    loadConfiguration();
    return () => controller.abort();
  }, [configurationAttempt]);

  useEffect(() => {
    if (!connectionError || retrying) return;
    const timer = setTimeout(() => {
      setRetrying(true);
      retryConfiguration((attempt) => attempt + 1);
    }, 15000);
    return () => clearTimeout(timer);
  }, [connectionError, retrying]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }, [messages, isLoading]);

  const previews = useRef(new Map());
  const [preview, setPreview] = useState(null);
  const dialog = useRef(null);

  function viewDocument(doc) {
    setPreview({ doc, url: documentUrl(doc) });
    dialog.current.showModal();
  }

  function closePreview() {
    if (preview?.doc.file) URL.revokeObjectURL(preview.url);
    setPreview(null);
  }

  function openTab(doc) {
    const existing = previews.current.get(doc);
    if (existing && !existing.closed) return existing.focus();
    const popup = previewDocument(doc, dark);
    if (!popup) return setError("Allow pop-ups to preview documents.");
    previews.current.set(doc, popup);
    popup.addEventListener("pagehide", () => previews.current.delete(doc), { once: true });
  }

  async function removeDocument(doc, timestamp) {
    previews.current.get(doc)?.close();
    previews.current.delete(doc);
    const remaining = attachments.filter((item) => item !== doc);
    setAttachments(remaining);
    setError("");
    const saved = chats.find((chat) => chat.id === activeId);
    if (!saved?.attachments.includes(doc)) return;
    // Older chats did not record which turn first included an attachment.
    const first = messages.findIndex((message) => message.files?.includes(doc.name));
    if (!messages.length && !remaining.length) {
      try {
        await deleteChat(saved.id);
        setChats((previous) => previous.filter((item) => item.id !== saved.id));
        setActiveId(null);
      } catch {
        setStorageError("Could not remove the saved document.");
      }
      return;
    }
    const updated = messages.map((message, index) => ({
      ...message,
      files: message.files?.filter((name) => name !== doc.name),
      excluded: message.excluded || (first < 0 ? !messages.some((item) => item.files) : index >= first),
    }));
    setMessages(updated);
    remember({ id: activeId, messages: updated, attachments: saved.attachments.filter((item) => item !== doc), updated: timestamp });
  }

  async function uploadFiles(event) {
    const files = Array.from(event.target.files);
    event.target.value = "";
    if (!files.length || pending.current) return;
    if (files.length + attachments.length > 5) {
      setError("Attach up to five documents.");
      return;
    }
    pending.current = true;
    setUploading(true);
    setError("");
    const next = [...attachments];
    const id = activeId ?? crypto.randomUUID();
    try {
      for (const file of files) {
        if (next.some((doc) => doc.name === file.name)) {
          throw new Error(`${file.name} is already attached.`);
        }
        if (file.size > 10 * 1024 * 1024) throw new Error("Maximum file size is 10 MB.");
        const response = await fetch(`${API_URL}/upload?name=${encodeURIComponent(file.name)}`, {
          method: "POST",
          body: file,
          signal: AbortSignal.timeout(180000),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(`${file.name}: ${data.detail}`);
        if (next.reduce((sum, doc) => sum + doc.text.length, data.text.length) > 100000) {
          throw new Error("Attachments exceed 100,000 characters in total.");
        }
        next.push({ ...data, file });
        const uploaded = [...next];
        setAttachments(uploaded);
        setActiveId(id);
        remember({ id, messages, attachments: uploaded, updated: Date.now() });
      }
    } catch (error) {
      setError(error.message);
    } finally {
      pending.current = false;
      setUploading(false);
    }
  }

  async function sendMessage(event) {
    event.preventDefault();

    const text = question.trim();

    if (!text || pending.current || !selectedModel || (!usage && !unavailable) || limitNotice) {
      return;
    }

    pending.current = true;
    const userMessage = {
      role: "user",
      content: text,
      files: attachments.map((doc) => doc.name),
    };

    setMessages((previous) => [...previous, userMessage]);

    setQuestion("");
    setError("");
    setIsLoading(true);

    try {
      const response = await fetch(`${API_URL}/chat`, {
        method: "POST",
        signal: AbortSignal.timeout(240000),
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          question: text,
          model: selectedModel,
          level,
          attachments: attachments.map(({ name, text }) => ({ name, text })),
          use_project_documents: !messages.some((message) => message.excluded),
          history: messages.filter((message) => !message.excluded).slice(-8).map(({ role, content }) => ({
            role, content: Array.from(content).slice(0, 2000).join(""),
          })),
        }),
      });

      const data = await response.json();

      if (response.status === 429 && data.detail?.code === "daily_limit") {
        setUsage(data.detail.usage);
        setMessages(messages);
        setQuestion(text);
        return;
      }

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Failed to get a response.",
        );
      }

      const assistantMessage = {
        role: "assistant",
        content: data.answer,
        model: data.requested_model || selectedModel,
        metrics: data,
      };

      const completed = [...messages, userMessage, assistantMessage];
      const id = activeId ?? crypto.randomUUID();
      setActiveId(id);
      setMessages(completed);
      remember({ id, messages: completed, attachments, updated: Date.now() });
    } catch (error) {
      setMessages((previous) => previous.filter((message) => message !== userMessage));
      if (error.name === "TimeoutError") {
        setError("Request timed out. Please try again.");
      } else if (error instanceof TypeError || error instanceof SyntaxError) {
        setError("Could not reach the backend. Check the server and try again.");
      } else {
        setError(error.message);
      }
      setQuestion(text);
    } finally {
      pending.current = false;
      setIsLoading(false);
    }
  }

  function editTitle(chat) {
    setDraftTitle(chatTitle(chat));
    setEditingId(chat.id);
  }

  function openChat(chat) {
    setActiveId(chat.id);
    setMessages(chat.messages);
    setAttachments(chat.attachments);
    const model = chat.messages.at(-1)?.model;
    if (Object.values(models).includes(model)) setSelectedModel(model);
    setQuestion("");
    setError("");
    if (window.matchMedia("(max-width: 768px)").matches) setSidebarOpen(false);
  }

  async function removeChat(chat) {
    if (!window.confirm("Delete this conversation and its saved attachments?")) return;
    try {
      await deleteChat(chat.id);
      for (const doc of chat.attachments) previews.current.get(doc)?.close();
      setChats((previous) => previous.filter((item) => item.id !== chat.id));
      if (activeId === chat.id) newChat();
    } catch {
      setStorageError("Could not delete the saved chat.");
    }
  }

  function newChat() {
    setActiveId(null);
    setSearch("");
    setMessages([]);
    setAttachments([]);
    setQuestion("");
    setError("");
  }

  function getModelName(modelId) {
    return (
      Object.keys(models).find((name) => models[name] === modelId) || modelId
    );
  }

  return (
    <div className="app" data-theme={dark ? "dark" : "light"}>
      <div className="theme-picker">
        <Picker heading="Select theme" value={theme} onSelect={changeTheme}
          options={{ System: "system", Light: "light", Dark: "dark" }}
          icon={<ThemeIcon size={17} aria-hidden="true" />} />
      </div>
      <button
        type="button"
        className="sidebar-toggle"
        aria-controls="sidebar"
        aria-expanded={sidebarOpen}
        aria-label={sidebarLabel}
        title={sidebarLabel}
        onClick={() => setSidebarOpen((open) => !open)}
      >
        {sidebarOpen ? <PanelLeftClose size={20} /> : <PanelLeftOpen size={20} />}
      </button>
      <SidebarResize open={sidebarOpen}>
        <div className="brand">
          <span>VELERI Assistant</span>
        </div>

        <button aria-label="New chat" className="new-chat" onClick={newChat} disabled={uploading || isLoading || !selectedModel}>
          <Plus size={18} />
          <span>New chat</span>
        </button>

        <section className="history" aria-label="Chat history">
          <label className="chat-search">
            <Search size={17} />
            <input type="search" placeholder="Search chats" aria-label="Search chats"
              value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <div className="history-heading">{query ? "Search results" : "Recent chats"}</div>

          <div className="history-list">
            {!results.length && <span>{query ? "No matching chats" : "No chats yet"}</span>}
            {results.map((chat) => {
              const title = chatTitle(chat);
              return (
                <div className="history-row" key={chat.id}>
                  {editingId === chat.id ? (
                    <form className="rename-chat" onSubmit={(event) => {
                      event.preventDefault();
                      if (!draftTitle.trim()) return;
                      remember({ ...chat, title: draftTitle.trim() });
                      setEditingId(null);
                    }}>
                      <input autoFocus onBlur={() => setEditingId(null)} aria-label="Chat name" value={draftTitle}
                        onFocus={(event) => event.target.select()}
                        onChange={(event) => setDraftTitle(event.target.value)}
                        onKeyDown={(event) => {
                          if (event.key === "Escape") setEditingId(null);
                        }} />
                    </form>
                  ) : <button
                    className="history-title" data-searching={Boolean(query)}
                    aria-current={activeId === chat.id ? "true" : undefined}
                    title={title}
                    disabled={isLoading || uploading}
                    onDoubleClick={() => editTitle(chat)}
                    onClick={() => openChat(chat)}
                  >
                    <span className={shimmerId === chat.id && !query ? "title-shimmer" : undefined}>{highlightedTitle(title, query)}</span>
                  </button>}
                  <button
                    className="history-actions"
                    aria-label={`Chat options: ${title}`}
                    popoverTarget={`options-${chat.id}`}
                    onClick={positionChatMenu}
                  >
                    <Ellipsis size={18} />
                  </button>
                  <div id={`options-${chat.id}`} popover="auto"
                    className="picker-panel chat-menu" role="group" aria-label="Chat options">
                    <div className="picker-heading">Documents</div>
                    {!chat.attachments.length && <div className="picker-heading">No saved attachments</div>}
                    {chat.attachments.map((doc) => (
                      <button key={doc.name} title={doc.name}
                        onClick={(event) => {
                          event.currentTarget.parentElement.hidePopover();
                          viewDocument(doc);
                        }}>
                        <FileText size={16} />
                        <span>{doc.name}</span>
                      </button>
                    ))}
                    <button disabled={isLoading || uploading} onClick={(event) => {
                      event.currentTarget.parentElement.hidePopover();
                      editTitle(chat);
                    }}>
                      <Pencil size={16} /> Rename chat
                    </button>
                    <button className="history-delete" disabled={isLoading || uploading}
                      onClick={(event) => {
                        event.currentTarget.parentElement.hidePopover();
                        removeChat(chat);
                      }}>
                      <Trash2 size={16} /> Delete chat
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <HealthStatus apiUrl={API_URL} />
        <DailyUsage usage={usage} unavailable={unavailable} resetTime={resetTime} />
      </SidebarResize>

      <main className="chat">
        <section className="messages">
          <div className="conversation">
            {messages.length === 0 && (
              <div ref={reveal} className="welcome">
                <Bot size={48} />
                <h1>How can I help you?</h1>
                <p>Ask a question or explore your documents.</p>
              </div>
            )}

            {messages.map((message, index) => (
              <div key={index} className={`message ${message.role}`}
                ref={index === messages.length - 1 ? reveal : null}>
                {message.role === "user" ? (
                  <div className="user-bubble">
                    {message.files?.map((name) => {
                      const file = attachments.find((item) => item.name === name);
                      return file && (
                        <button className="sent-file" key={name} onClick={() => viewDocument(file)}>
                          <FileText size={15} />{name}
                        </button>
                      );
                    })}
                    {message.content}
                  </div>
                ) : (
                  <div className="assistant-response">
                    <div className="assistant-name">
                      <Bot size={20} />
                      {getModelName(message.model)}
                    </div>

                    <ReactMarkdown>{message.content}</ReactMarkdown>

                    {message.metrics.documents.length > 0 && (
                      <div className="sources">
                        Sources used:
                        {message.metrics.documents.map((name) => {
                          const files = messages[index - 1]?.files;
                          const attached = files ? files.includes(name) : !message.excluded;
                          const source = projectDocs.get(name) ??
                            (attached && attachments.find((doc) => doc.name === name));
                          return source ? (
                            <button type="button" key={name} onClick={() => viewDocument(source)}>
                              <FileText size={14} />{source.name}
                            </button>
                          ) : (
                            <span key={name}>{name} (unavailable)</span>
                          );
                        })}
                      </div>
                    )}

                    <div className="metrics">
                      <span>
                        {(message.metrics.response_time_ms / 1000).toFixed(2)} s
                      </span>

                      <span>{message.metrics.input_tokens ?? "N/A"} input</span>
                      <span>{message.metrics.output_tokens ?? "N/A"} output</span>
                      <span>{message.metrics.api_calls} API {message.metrics.api_calls === 1 ? "call" : "calls"}</span>
                    </div>

                    {message.metrics.truncated && (
                      <p ref={reveal} className="error">Response truncated.</p>
                    )}
                  </div>
                )}
              </div>
            ))}

            {isLoading && (
              <div className="loading" role="status" aria-label="Waiting for response" ref={bounceDots}>
                <span />
                <span />
                <span />
              </div>
            )}

            <div ref={messagesEndRef} />
          </div>
        </section>

        <footer ref={reveal} className="composer">
          {(attachments.length > 0 || uploading) && (
            <div className="attachments" aria-live="polite">
              {attachments.map((doc) => (
                <div ref={reveal} className="attachment" key={doc.name}>
                  <button className="preview-file" title={doc.name} onClick={() => viewDocument(doc)}>
                    <FileText size={16} />
                    <span>{doc.name}</span>
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove ${doc.name}`}
                    disabled={uploading || isLoading}
                    onClick={(event) => removeDocument(doc, performance.timeOrigin + event.timeStamp)}
                  >
                    <X size={15} />
                  </button>
                </div>
              ))}
              {uploading && <span>Reading document…</span>}
            </div>
          )}
          {limitNotice && <p className="limit-notice" role="status">{limitNotice}</p>}
          <form onSubmit={sendMessage}>
            <input
              ref={fileInput}
              hidden
              multiple
              type="file"
              accept=".pdf,.docx,.txt,.md,.csv,.json"
              onChange={uploadFiles}
            />
            <button
              type="button"
              className="attach"
              title="Attach documents (PDF, DOCX, TXT, MD, CSV, JSON)"
              aria-label="Attach documents"
              disabled={uploading || isLoading || !selectedModel}
              onClick={() => fileInput.current.click()}
            >
              <Plus size={23} />
            </button>
            <textarea
              placeholder="Ask anything..."
              value={question}
              onChange={(event) => {
                setQuestion(event.target.value);
                setError("");
              }}
              onKeyDown={(event) => {
                if (
                  event.key === "Enter" &&
                  !event.shiftKey &&
                  !event.nativeEvent.isComposing
                ) {
                  event.preventDefault();
                  event.currentTarget.form.requestSubmit();
                }
              }}
              rows={1}
              maxLength={4000}
              disabled={isLoading || !selectedModel}
              aria-label="Message"
            />

            <ModelPicker
              models={models}
              model={selectedModel}
              reasoning={reasoning}
              level={level}
              onLevel={setLevel}
              disabled={isLoading || !selectedModel}
              onSelect={(id) => {
                setSelectedModel(id);
                setError("");
              }}
            />
            <button
              type="submit"
              aria-label="Send message"
              disabled={Boolean(limitNotice) || (!usage && !unavailable) || !question.trim() || uploading || isLoading || !selectedModel}
            >
              <ArrowUp size={21} />
            </button>
          </form>

          <p>AI can make mistakes. Verify important information.</p>
        </footer>
      </main>
      <Notification
        connection={connectionError && !noticeHidden}
        message={error || storageError}
        retrying={retrying}
        onRetry={() => {
          setRetrying(true);
          retryConfiguration((attempt) => attempt + 1);
        }}
        onDismiss={() => {
          if (connectionError && !noticeHidden) setNoticeHidden(true);
          else if (error) setError("");
          else setStorageError("");
        }}
      />
      <dialog ref={dialog} className="preview-modal" aria-label={preview?.doc.name}
        onClose={closePreview}
        onClick={(event) => {
          if (event.target === event.currentTarget) dialog.current.close();
        }}>
        {preview && <Viewer {...preview} close={() => dialog.current.close()}
          openTab={() => openTab(preview.doc)} />}
      </dialog>
    </div>
  );
}

export default App;
