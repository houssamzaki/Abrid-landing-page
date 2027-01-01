const form = document.getElementById("legal-ask");
const question = document.getElementById("legal-question");
const thread = document.getElementById("legal-thread");
const welcome = document.getElementById("legal-welcome");
const newChat = document.getElementById("legal-new");
const send = form.querySelector('button[type="submit"]');

function appendMessage(speaker, style, text) {
  const message = document.createElement("article");
  message.className = `legal-message ${style}`;
  const label = document.createElement("h2");
  label.textContent = speaker;
  const body = document.createElement("div");
  body.dir = "auto";
  body.textContent = text;
  message.append(label, body);
  thread.append(message);
  return body;
}

newChat.addEventListener("click", () => {
  thread.replaceChildren();
  welcome.hidden = false;
  newChat.hidden = true;
  form.reset();
  question.focus();
});

for (const suggestion of welcome.querySelectorAll("button")) {
  suggestion.addEventListener("click", () => {
    question.value = suggestion.textContent.trim();
    form.requestSubmit();
  });
}

question.addEventListener("keydown", (event) => {
  if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    form.requestSubmit();
  }
});

function showAnswer(answer, text) {
  const sources = new Map();
  const list = document.createElement("ol");
  list.setAttribute("aria-label", "Sources officielles");
  const citation = /(?: · )?\[([^\]\n]+)\]\((https:\/\/www\.cndp\.ma\/[^\s)]+)\)/g;
  answer.replaceChildren();
  for (const paragraph of text.split("\n\n")) {
    const line = document.createElement("p");
    const refs = document.createElement("span");
    refs.className = "legal-refs";
    let end = 0;
    for (const match of paragraph.matchAll(citation)) {
      const [, title, url] = match;
      if (!sources.has(url)) {
        const item = document.createElement("li");
        const link = document.createElement("a");
        link.href = url;
        link.textContent = title;
        item.append(link);
        list.append(item);
        sources.set(url, sources.size + 1);
      }
      const ref = document.createElement("a");
      ref.href = url;
      ref.className = "legal-ref";
      ref.textContent = String(sources.get(url));
      ref.setAttribute("aria-label", "Source " + ref.textContent + ", " + title);
      ref.title = title;
      line.append(paragraph.slice(end, match.index));
      refs.append(ref);
      end = match.index + match[0].length;
    }
    line.append(paragraph.slice(end));
    if (refs.childElementCount) line.append(refs);
    answer.append(line);
  }
  if (sources.size) {
    if (sources.has("https://www.cndp.ma/wp-content/uploads/2023/11/Loi-09-08-Fr.pdf#page=9")) {
      const edition = document.createElement("time");
      edition.className = "legal-edition";
      edition.dateTime = "2009-03-05";
      edition.textContent = "Édition française du 5 mars 2009";
      answer.prepend(edition);
    }
    answer.parentElement.querySelector("h2").textContent = "Explication";
    const heading = document.createElement("h3");
    heading.textContent = "Sources officielles";
    answer.append(heading, list);
  }
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const message = question.value.trim();
  if (send.disabled || !message) return;
  welcome.hidden = true;
  newChat.hidden = false;
  appendMessage("Vous", "legal-user", message);
  const answer = appendMessage("ABRID", "legal-assistant", "Consultation des sources vérifiées…");
  thread.scrollTop = thread.scrollHeight;
  question.value = "";
  question.focus();
  send.disabled = newChat.disabled = true;
  try {
    const response = await fetch("/api/legal/ask", {
      method: "POST",
      headers: {"Content-Type": "application/json"},
      body: JSON.stringify({question: message}),
    });
    const result = await response.json();
    if (!response.ok) {
      throw new Error(typeof result.detail === "string" ? result.detail : "Vérifiez votre question et réessayez.");
    }

    showAnswer(answer, result.answer);
  } catch (error) {
    answer.textContent = error instanceof TypeError || error instanceof SyntaxError
      ? "Connexion impossible. Vérifiez que le serveur ABRID est ouvert, puis réessayez."
      : error.message;
    if (!question.value) question.value = message;
  } finally {
    send.disabled = newChat.disabled = false;
    const messageTop = answer.parentElement.offsetTop - thread.offsetTop;
    thread.scrollTop = Math.min(messageTop, thread.scrollHeight - thread.clientHeight);
  }
});
