const form = document.querySelector("#chat-form");
const prompt = document.querySelector("#prompt");
const response = document.querySelector(".response");
const copy = document.querySelector("#response-copy");
const motionToggle = document.querySelector(".motion-toggle");
const deepThink = document.querySelector(".tool");

motionToggle.hidden = false;
motionToggle.addEventListener("click", () => {
  const paused = document.body.classList.toggle("motion-paused");
  motionToggle.textContent = paused ? "Play background" : "Pause background";
});

deepThink.addEventListener("click", () => {
  deepThink.setAttribute("aria-pressed", String(deepThink.getAttribute("aria-pressed") === "false"));
});

for (const suggestion of document.querySelectorAll(".suggestions button")) {
  suggestion.addEventListener("click", () => {
    prompt.value = suggestion.textContent;
    prompt.focus();
  });
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const message = prompt.value.trim();
  if (!message) return;
  response.classList.add("visible");
  copy.textContent = 'I’m ready to explore "' + message + '". Connect your sources to ground this answer.';
});
