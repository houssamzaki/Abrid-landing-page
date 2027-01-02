(() => {
const SVG_NS = "http://www.w3.org/2000/svg";
const NO_INDEX_MESSAGE = "Index a document before asking a question.";

function createIcon(paths, size = 15) {
  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("width", String(size));
  svg.setAttribute("height", String(size));
  svg.setAttribute("fill", "none");
  svg.setAttribute("stroke", "currentColor");
  svg.setAttribute("stroke-width", "1.9");
  svg.setAttribute("stroke-linecap", "round");
  svg.setAttribute("stroke-linejoin", "round");
  svg.setAttribute("aria-hidden", "true");
  for (const d of paths) {
    const path = document.createElementNS(SVG_NS, "path");
    path.setAttribute("d", d);
    svg.append(path);
  }
  return svg;
}

const ICONS = {
  copy: () => createIcon(["M9 9h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H9a2 2 0 0 1-2-2V11a2 2 0 0 1 2-2Z", "M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"]),
  check: () => createIcon(["M20 6 9 17l-5-5"]),
  edit: () => createIcon(["M12 20h9", "M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z"]),
  retry: () => createIcon(["M3 12a9 9 0 1 0 3-6.7L3 8", "M3 3v5h5"]),
};

async function requestRug(path, contentType, body) {
  const response = await fetch(path, {
    method: "POST",
    headers: {"Content-Type": contentType},
    body,
  });
  const result = await response.json();
  if (!response.ok) {
    throw new Error(typeof result.detail === "string" ? result.detail : "Check your input and try again.");
  }
  return result;
}

function makeActionButton(iconName, label, onClick, textLabel = "") {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = "icon-btn";
  btn.setAttribute("aria-label", label);
  btn.title = label;
  btn.append(ICONS[iconName]());
  if (textLabel) {
    const span = document.createElement("span");
    span.textContent = textLabel;
    btn.append(span);
  }
  btn.addEventListener("click", onClick);
  return btn;
}

function makeCopyButton(getText, label, textLabel = "") {
  let resetTimer;
  const setButtonContent = (iconName, title) => {
    btn.replaceChildren(ICONS[iconName]());
    if (textLabel) {
      const span = document.createElement("span");
      span.textContent = iconName === "check" ? "Copied" : textLabel;
      btn.append(span);
    }
    btn.title = title;
  };
  const btn = makeActionButton("copy", label, async () => {
    try {
      await navigator.clipboard.writeText(getText());
      setButtonContent("check", "Copied");
      clearTimeout(resetTimer);
      resetTimer = setTimeout(() => setButtonContent("copy", label), 1600);
    } catch {}
  }, textLabel);
  return btn;
}

function scrollThreadToBottom() {
  const thread = document.getElementById("chat");
  if (!thread) return;
  requestAnimationFrame(() => {
    thread.scrollTop = thread.scrollHeight;
  });
}

// Document upload form
const uploadForm = document.getElementById("rag-upload");
const uploadStatus = document.getElementById("rag-upload-status");
const indexedBadge = document.getElementById("indexed-badge");

uploadForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = uploadForm.querySelector('button[type="submit"]');
  if (button.disabled) return;
  if (location.protocol === "file:") {
    uploadStatus.textContent = "Open Abrid through the local server to use your sources.";
    return;
  }
  const file = document.getElementById("rag-file").files[0];
  if (!file) return;
  button.disabled = true;
  uploadStatus.textContent = "Indexing document…";
  try {
    const query = new URLSearchParams({filename: file.name});
    const result = await requestRug("/api/sources?" + query, "application/octet-stream", file);
    uploadStatus.textContent = `Indexed ${result.source} (${result.passages} ${result.passages === 1 ? "passage" : "passages"}).`;
    if (indexedBadge) {
      indexedBadge.textContent = result.source;
      indexedBadge.title = `Indexed: ${result.source} (${result.passages})`;
      indexedBadge.hidden = false;
    }
  } catch (error) {
    uploadStatus.textContent = error.message;
  } finally {
    button.disabled = false;
  }
});

// Conversational chat thread
const askForm = document.getElementById("rag-ask");
const questionInput = document.getElementById("rag-question");
const sendButton = askForm.querySelector('button[type="submit"]');
const messagesEl = document.getElementById("chat-messages");
const newChatButton = document.getElementById("new-chat");
let turnCounter = 0;
let activeRunId = 0;
let activeTimerId = null;
let isAsking = false;

function syncSendState() {
  if (!sendButton || !questionInput) return;
  sendButton.disabled = isAsking || !questionInput.value.trim();
}
if (questionInput) {
  questionInput.addEventListener("input", syncSendState);
  syncSendState();
}

function cancelPendingRun() {
  activeRunId += 1;
  isAsking = false;
  if (activeTimerId !== null) {
    clearInterval(activeTimerId);
    activeTimerId = null;
  }
}

function setConversationActive(active) {
  document.body.classList.toggle("has-messages", active);
  if (newChatButton) newChatButton.hidden = !active;
  if (questionInput) questionInput.rows = active ? 1 : 2;
}

if (newChatButton) {
  newChatButton.addEventListener("click", () => {
    cancelPendingRun();
    newChatButton.disabled = false;
    messagesEl.replaceChildren();
    setConversationActive(false);
    questionInput.value = "";
    syncSendState();
    if (window.abridResizePrompt) window.abridResizePrompt();
    questionInput.focus();
  });
}

function startInlineEdit(article, currentText, bubble, actions) {
  if (article.querySelector(".msg-edit-box")) return;
  const editor = document.createElement("div");
  editor.className = "msg-edit-box";

  const textarea = document.createElement("textarea");
  textarea.className = "msg-edit-input";
  textarea.dir = "auto";
  textarea.maxLength = 2000;
  textarea.value = currentText;
  textarea.setAttribute("aria-label", "Edit message");

  const btnRow = document.createElement("div");
  btnRow.className = "msg-edit-actions";
  const cancelBtn = document.createElement("button");
  cancelBtn.type = "button";
  cancelBtn.className = "msg-edit-cancel";
  cancelBtn.textContent = "Cancel";
  const saveBtn = document.createElement("button");
  saveBtn.type = "button";
  saveBtn.className = "msg-edit-save";
  saveBtn.textContent = "Save & Send";
  btnRow.append(cancelBtn, saveBtn);
  editor.append(textarea, btnRow);

  bubble.hidden = true;
  actions.hidden = true;
  article.append(editor);
  textarea.focus();
  textarea.setSelectionRange(textarea.value.length, textarea.value.length);

  const closeEditor = () => {
    editor.remove();
    bubble.hidden = false;
    actions.hidden = false;
  };

  const commitEdit = () => {
    const updated = textarea.value.trim();
    if (!updated) return;
    cancelPendingRun();
    editor.remove();
    bubble.textContent = updated;
    bubble.hidden = false;
    actions.hidden = false;
    article.dataset.text = updated;
    // Remove subsequent turns so the edited message regenerates cleanly.
    while (article.nextElementSibling) {
      article.nextElementSibling.remove();
    }
    runAsk(updated);
  };

  cancelBtn.addEventListener("click", closeEditor);
  saveBtn.addEventListener("click", commitEdit);
  textarea.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeEditor();
    } else if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      commitEdit();
    }
  });
}

function appendUserMessage(text) {
  const article = document.createElement("article");
  article.className = "msg msg-user";
  article.dataset.text = text;

  const bubble = document.createElement("div");
  bubble.className = "msg-bubble";
  bubble.dir = "auto";
  bubble.textContent = text;

  const actions = document.createElement("div");
  actions.className = "msg-actions";
  actions.append(
    makeCopyButton(() => article.dataset.text, "Copy message"),
    makeActionButton("edit", "Edit message", () => {
      startInlineEdit(article, article.dataset.text, bubble, actions);
    }, "Edit"),
  );

  article.append(bubble, actions);
  messagesEl.append(article);
  return article;
}

function createAssistantTurn() {
  turnCounter += 1;
  const turnId = `turn-${turnCounter}`;
  const article = document.createElement("article");
  article.className = "msg msg-assistant";

  const head = document.createElement("div");
  head.className = "msg-assistant-head";
  const avatar = document.createElement("span");
  avatar.className = "msg-avatar";
  const avatarImg = document.createElement("img");
  avatarImg.src = "../assets/abrid-mascot-avatar.png";
  avatarImg.alt = "";
  avatarImg.width = 30;
  avatarImg.height = 30;
  avatarImg.decoding = "async";
  avatar.append(avatarImg);

  const loader = document.createElement("div");
  loader.className = "abrid-loader";
  loader.setAttribute("role", "status");

  const svg = document.createElementNS(SVG_NS, "svg");
  svg.setAttribute("viewBox", "0 0 120 120");
  svg.setAttribute("aria-hidden", "true");

  const mark = document.createElementNS(SVG_NS, "g");
  mark.setAttribute("class", "abrid-mark");
  const markPath1 = document.createElementNS(SVG_NS, "path");
  markPath1.setAttribute("d", "M17 94C18 68 32 57 55 50C76 44 86 38 87 23C88 13 104 14 104 25C103 50 87 62 63 69C43 75 34 81 33 97C32 108 16 106 17 94Z");
  const markCircle = document.createElementNS(SVG_NS, "circle");
  markCircle.setAttribute("cx", "25");
  markCircle.setAttribute("cy", "24");
  markCircle.setAttribute("r", "9");
  const markPath2 = document.createElementNS(SVG_NS, "path");
  markPath2.setAttribute("d", "M42.020 93.446C43.878 84.828 48.565 82.205 65.442 77.142C85.806 71.203 103.224 60.640 109.718 41.197");
  markPath2.setAttribute("fill", "none");
  markPath2.setAttribute("stroke", "currentColor");
  markPath2.setAttribute("stroke-width", "5");
  markPath2.setAttribute("stroke-linecap", "round");
  mark.append(markPath1, markCircle, markPath2);
  svg.append(mark);

  const dots = [
    ["109px", "43px", "61.9px", "66.8px", "-720ms", "5.64", "0.94"],
    ["92px", "65px", "39.6px", "73.0px", "-600ms", "5.76", "0.96"],
    ["66px", "77px", "17.4px", "79.1px", "-480ms", "5.88", "0.98"],
    ["42px", "93px", "-4.1px", "86.0px", "-360ms", "6", "1"],
    ["96px", "24px", "48.5px", "56.1px", "-600ms", "5.4", "0.9"],
    ["83px", "48px", "27.4px", "62.2px", "-480ms", "5.52", "0.92"],
    ["59px", "59px", "5.1px", "68.4px", "-360ms", "5.64", "0.94"],
    ["25px", "95px", "-16.4px", "74.5px", "-240ms", "5.76", "0.96"],
    ["93px", "36px", "35.7px", "44.6px", "-480ms", "5.16", "0.86"],
    ["71px", "55px", "14.3px", "51.1px", "-360ms", "5.28", "0.88"],
    ["44px", "65px", "-7.7px", "57.6px", "-240ms", "5.4", "0.9"],
    ["28px", "82px", "-29.7px", "63.2px", "-120ms", "5.52", "0.92"],
    ["89px", "43px", "23.5px", "34.0px", "-360ms", "4.92", "0.82"],
    ["52px", "61px", "2.0px", "40.1px", "-240ms", "5.04", "0.84"],
    ["25px", "24px", "-20.3px", "46.9px", "-120ms", "5.16", "0.86"],
    ["34px", "73px", "-41.8px", "53.0px", "0ms", "5.28", "0.88"],
  ];
  for (const [x, y, gx, gy, delay, r, opacity] of dots) {
    const g = document.createElementNS(SVG_NS, "g");
    g.setAttribute("class", "abrid-dot");
    g.setAttribute("style", `--x:${x};--y:${y};--gx:${gx};--gy:${gy};--delay:${delay}`);
    const c = document.createElementNS(SVG_NS, "circle");
    c.setAttribute("r", r);
    c.setAttribute("opacity", opacity);
    g.append(c);
    svg.append(g);
  }

  const label = document.createElement("span");
  label.textContent = "Abrid";
  head.append(avatar, label);

  const statusText = document.createElement("span");
  statusText.textContent = "Thinking · 0s";
  loader.append(svg, statusText);

  const body = document.createElement("div");
  body.className = "msg-body";
  body.dir = "auto";

  article.append(head, loader, body);
  messagesEl.append(article);
  return {article, head, status: loader, statusText, body, turnId};
}

function renderAnswerText(container, text, citations, turnId) {
  container.replaceChildren();
  const byId = new Map(citations.map((item) => [item.id, item]));
  const refPattern = /\[(S\d+)\]/g;

  for (const para of text.split(/\n{2,}/)) {
    const p = document.createElement("p");
    let cursor = 0;
    for (const match of para.matchAll(refPattern)) {
      const id = match[1];
      const cite = byId.get(id);
      if (!cite) continue;
      p.append(para.slice(cursor, match.index));
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "cite-chip";
      chip.textContent = id;
      chip.title = `${cite.source}${cite.page ? `, page ${cite.page}` : ""}`;
      chip.addEventListener("click", () => {
        const details = document.getElementById(`${turnId}-sources`);
        const card = document.getElementById(`${turnId}-cite-${id}`);
        if (details) details.open = true;
        if (card) {
          card.scrollIntoView({behavior: "smooth", block: "nearest"});
          card.classList.add("is-highlighted");
          setTimeout(() => card.classList.remove("is-highlighted"), 1800);
        }
      });
      p.append(chip);
      cursor = match.index + match[0].length;
    }
    p.append(para.slice(cursor));
    container.append(p);
  }
}

function buildCitationsBlock(citations, turnId) {
  const details = document.createElement("details");
  details.className = "msg-citations";
  details.id = `${turnId}-sources`;

  const summary = document.createElement("summary");
  summary.textContent = `${citations.length} ${citations.length === 1 ? "source" : "sources"}`;

  const list = document.createElement("ul");
  list.className = "citations-list";
  for (const {id, source, page, text} of citations) {
    const item = document.createElement("li");
    item.className = "citation-card";
    item.id = `${turnId}-cite-${id}`;

    const head = document.createElement("div");
    head.className = "citation-head";
    const idBadge = document.createElement("span");
    idBadge.className = "citation-id";
    idBadge.textContent = id;
    const title = document.createElement("span");
    title.textContent = `${source}${page ? ` · page ${page}` : ""}`;
    head.append(idBadge, title);

    const excerpt = document.createElement("p");
    excerpt.className = "citation-text";
    excerpt.textContent = text;

    item.append(head, excerpt);
    list.append(item);
  }

  details.append(summary, list);
  return details;
}

async function runAsk(question) {
  cancelPendingRun();
  isAsking = true;
  const runId = activeRunId;
  const startedAt = performance.now();
  // Random preview pause up to 5s (1.0s–5.0s) so the live counter is visible even on instant local responses.
  const minDelayMs = 1000 + Math.random() * 4000;
  const turn = createAssistantTurn();
  scrollThreadToBottom();
  syncSendState();
  if (newChatButton) newChatButton.disabled = true;

  activeTimerId = setInterval(() => {
    if (runId !== activeRunId) return;
    const elapsed = Math.floor((performance.now() - startedAt) / 1000);
    turn.statusText.textContent = `Thinking · ${elapsed}s`;
  }, 250);

  const stopTimer = () => {
    if (activeTimerId !== null) {
      clearInterval(activeTimerId);
      activeTimerId = null;
    }
  };

  const finish = (text, citations = [], mode = "normal") => {
    if (runId !== activeRunId) return;
    stopTimer();
    turn.status.remove();

    turn.article.classList.remove("is-notice", "is-error");
    if (mode === "notice") turn.article.classList.add("is-notice");
    if (mode === "error") turn.article.classList.add("is-error");

    renderAnswerText(turn.body, text, citations, turn.turnId);

    if (citations.length) {
      turn.article.append(buildCitationsBlock(citations, turn.turnId));
    }

    const actions = document.createElement("div");
    actions.className = "msg-actions";
    actions.append(
      makeCopyButton(() => text, "Copy answer"),
      makeActionButton("retry", "Retry question", () => {
        if (isAsking) return;
        sendMessage(question);
      }),
    );
    turn.article.append(actions);
    scrollThreadToBottom();
  };

  if (location.protocol === "file:") {
    await new Promise((resolve) => setTimeout(resolve, minDelayMs));
    finish("Open Abrid through the local server to use your sources.", [], "error");
    if (runId === activeRunId) {
      isAsking = false;
      syncSendState();
      if (newChatButton) newChatButton.disabled = false;
    }
    return;
  }

  try {
    const [result] = await Promise.all([
      requestRug("/api/ask", "application/json", JSON.stringify({question})),
      new Promise((resolve) => setTimeout(resolve, minDelayMs)),
    ]);
    const citations = Array.isArray(result.citations) ? result.citations : [];
    const mode = result.answer === NO_INDEX_MESSAGE ? "notice" : "normal";
    finish(result.answer, citations, mode);
  } catch (error) {
    const remaining = Math.max(0, minDelayMs - (performance.now() - startedAt));
    if (remaining > 0) await new Promise((resolve) => setTimeout(resolve, remaining));
    finish(error.message, [], "error");
  } finally {
    if (runId === activeRunId) {
      isAsking = false;
      syncSendState();
      if (newChatButton) newChatButton.disabled = false;
      questionInput.focus();
    }
  }
}

function sendMessage(rawQuestion) {
  const question = rawQuestion.trim();
  if (!question) {
    questionInput.focus();
    return;
  }
  if (isAsking) return;
  setConversationActive(true);
  appendUserMessage(question);
  questionInput.value = "";
  syncSendState();
  if (window.abridResizePrompt) window.abridResizePrompt();
  if (uploadForm && !uploadForm.hidden) {
    uploadForm.hidden = true;
    const toggle = document.querySelector("[aria-controls='rag-upload']");
    if (toggle) toggle.setAttribute("aria-expanded", "false");
  }
  runAsk(question);
}

askForm.addEventListener("submit", (event) => {
  event.preventDefault();
  sendMessage(questionInput.value);
});
})();
