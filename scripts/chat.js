const prompt = document.querySelector("#rag-question");
const askForm = document.querySelector("#rag-ask");
const themeToggle = document.querySelector(".theme-toggle");
const motionToggle = document.querySelector(".motion-toggle");
const addDocument = document.querySelector("[aria-controls='rag-upload']");
const upload = document.getElementById("rag-upload");
const uploadClose = upload ? upload.querySelector(".upload-close") : null;

function setTheme(light) {
  document.body.classList.toggle("light-mode", light);
  themeToggle.setAttribute("aria-pressed", String(light));
  themeToggle.textContent = light ? "Dark mode" : "Light mode";
}
try { setTheme(localStorage.getItem("abrid-chat-theme") === "light"); } catch { setTheme(false); }
themeToggle.addEventListener("click", () => {
  const light = !document.body.classList.contains("light-mode");
  setTheme(light);
  try { localStorage.setItem("abrid-chat-theme", light ? "light" : "dark"); } catch {}
});

function startBackground(canvas) {
  const context = canvas.getContext("2d");
  if (!context) return;

  // The browser interpolates this soft color field up to the viewport size.
  const { width, height } = canvas;
  const image = context.createImageData(width, height);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let paused = false;
  let frame;
  let lastTime;
  let time = 0;

  function draw() {
    const { sin, cos } = Math;
    for (let row = 0; row < height; row++) {
      const y = row / height;
      const drift = .13 * sin(6 * y + .79 * time);
      for (let col = 0; col < width; col++) {
        const x = col / width + drift;
        // Bend the current at different depths so crests spread and dissolve.
        const depth = y + .12 * sin(5 * x - 1.4 * time + 3 * y)
          + .045 * sin(11 * x + 5 * y - 1.91 * time);
        const swell = cos(10 * depth + 3 * x - .63 * time);
        const ripple = sin(17 * depth - 6 * x + 1.17 * time);
        const light = sin(7 * x + 4 * y - 1.08 * time);
        const glint = cos(34 * depth + 4 * ripple - 2.3 * time);
        const density = Math.max(0, .43 + .29 * swell + .12 * ripple + .26 * light - .085 * glint);
        const i = (row * width + col) * 4;
        image.data[i] = 92;
        image.data[i + 1] = 139 + 14 * ripple;
        image.data[i + 2] = 218;
        image.data[i + 3] = 138 * density * (.55 + Math.abs(y - .5));
      }
    }
    context.putImageData(image, 0, 0);
  }

  function animate(now) {
    time += Math.max(0, Math.min(now - lastTime, 50)) / 2000;
    lastTime = now;
    draw();
    frame = requestAnimationFrame(animate);
  }

  function updatePlayback() {
    cancelAnimationFrame(frame);
    if (paused || reduced.matches || document.hidden) return;
    lastTime = performance.now();
    frame = requestAnimationFrame(animate);
  }

  motionToggle.addEventListener("click", () => {
    paused = !paused;
    motionToggle.textContent = paused ? "Play background" : "Pause background";
    updatePlayback();
  });
  reduced.addEventListener("change", updatePlayback);
  document.addEventListener("visibilitychange", updatePlayback);
  draw();
  updatePlayback();
}

startBackground(document.querySelector(".chat-backdrop canvas"));

function setUploadOpen(open) {
  if (!upload || !addDocument) return;
  upload.hidden = !open;
  addDocument.setAttribute("aria-expanded", String(open));
  if (open) {
    const thread = document.getElementById("chat");
    if (thread && document.body.classList.contains("has-messages")) {
      requestAnimationFrame(() => { thread.scrollTop = thread.scrollHeight; });
    }
    document.getElementById("rag-file").focus();
  }
}
window.abridOpenUpload = () => setUploadOpen(true);

addDocument.addEventListener("click", () => {
  setUploadOpen(upload.hidden);
});
if (uploadClose) {
  uploadClose.addEventListener("click", () => {
    setUploadOpen(false);
    addDocument.focus();
  });
}
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && upload && !upload.hidden) {
    setUploadOpen(false);
    addDocument.focus();
  }
});

function resizePrompt() {
  if (!prompt) return;
  prompt.style.height = "auto";
  const max = 168;
  prompt.style.height = Math.min(prompt.scrollHeight, max) + "px";
}
window.abridResizePrompt = resizePrompt;
let clearNextNewline = false;
if (prompt) {
  prompt.addEventListener("input", () => {
    if (clearNextNewline && (prompt.value === "\n" || prompt.value === "\r\n")) {
      prompt.value = "";
      clearNextNewline = false;
    }
    resizePrompt();
  });
  prompt.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      if (prompt.value.trim()) {
        clearNextNewline = true;
        askForm.requestSubmit();
        setTimeout(() => {
          if (clearNextNewline && (prompt.value === "\n" || prompt.value === "\r\n")) {
            prompt.value = "";
            resizePrompt();
          }
          clearNextNewline = false;
        }, 0);
      }
    }
  });
}

for (const suggestion of document.querySelectorAll(".suggestions button")) {
  suggestion.addEventListener("click", () => {
    prompt.value = suggestion.textContent.trim();
    resizePrompt();
    prompt.dispatchEvent(new Event("input"));
    prompt.focus();
  });
}

const notice = document.querySelector("#legal-notice");
if (notice) {
  notice.addEventListener("cancel", (event) => event.preventDefault());
  notice.querySelector(".notice-agree").addEventListener("click", () => {
    notice.close();
    prompt.focus();
  });
  notice.querySelector(".notice-decline").addEventListener("click", () => location.replace("hero.html"));
  if (window.self === window.top || new URLSearchParams(location.search).get("preview") !== "1") notice.showModal();
}
