// The hero's live fund view: it moves between today's scores and the scores after each company's top three fixes while
// it is on screen, and the visitor can pick either. With reduced motion it does not play by itself.
(function () {
  const live = document.querySelector("#live");
  if (!live) return;
  const buttons = live.querySelectorAll("[data-show]");
  const fills = live.querySelectorAll("[data-after]");
  const show = (state) => {
    live.classList.toggle("is-after", state === "after");
    fills.forEach((el) => {
      el.classList.remove(el.dataset.now, el.dataset.after);
      el.classList.add(state === "after" ? el.dataset.after : el.dataset.now);
    });
    buttons.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.show === state)));
  };
  // Plays like a short product video: today, then the plan's effect, on a loop while it is on screen. A tap stops it.
  let touched = false, timer = null, state = "now";
  const stop = () => { clearTimeout(timer); timer = null; };
  const step = () => {
    state = state === "now" ? "after" : "now";
    show(state);
    timer = setTimeout(step, state === "after" ? 3600 : 2400);
  };
  buttons.forEach((b) => b.addEventListener("click", () => { touched = true; stop(); state = b.dataset.show; show(state); }));
  live.classList.add("js-live");
  const still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (still || !("IntersectionObserver" in window)) return;
  new IntersectionObserver((entries) => {
    const visible = entries.some((e) => e.isIntersecting);
    if (visible && !touched && !timer) timer = setTimeout(step, 1200);
    if (!visible) stop();
  }, { threshold: 0.4 }).observe(live);
})();

(function () {
  const form = document.querySelector("#access-form");
  if (!form) return;
  const errorEl = document.querySelector("#access-error");
  const okEl = document.querySelector("#access-ok");
  const orgLabel = document.querySelector("#org-label");

  form.addEventListener("change", () => {
    orgLabel.textContent = form.elements.kind.value === "company" ? "Company name" : "Firm name";
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const f = form.elements;
    const button = form.querySelector("button[type=submit]");
    errorEl.textContent = "";
    if (!form.checkValidity()) {
      errorEl.textContent = "Please fill in every field and use a valid work email.";
      return;
    }
    button.disabled = true;
    try {
      const res = await fetch("/api/request-access", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind: f.kind.value,
          name: f.name.value,
          email: f.email.value,
          org: f.org.value,
          role: f.role.value,
          situation: f.situation.value,
          website: f.website.value,
        }),
      });
      let data = {};
      try { data = await res.json(); } catch { /* keep empty */ }
      if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
      form.querySelectorAll("input, select, button").forEach((el) => { el.disabled = true; });
      okEl.textContent = "Thanks. We will email you an invite code. In the meantime, you can explore the demo.";
      okEl.hidden = false;
    } catch (err) {
      errorEl.textContent = err.message;
      button.disabled = false;
    }
  });
})();
