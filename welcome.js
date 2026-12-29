const motionToggle = document.querySelector(".motion-toggle");
motionToggle.hidden = false;
motionToggle.addEventListener("click", () => {
  const paused = document.documentElement.classList.toggle("motion-paused");
  motionToggle.textContent = paused ? "Play motion" : "Pause motion";
});

if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        entry.target.classList.replace("waiting", "revealed");
        observer.unobserve(entry.target);
      }
    }
  }, { threshold: 0.12 });

  for (const memory of document.querySelectorAll(".memory")) {
    memory.classList.add("waiting");
    observer.observe(memory);
  }
}
