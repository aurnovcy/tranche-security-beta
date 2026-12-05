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
      errorEl.textContent = "Fill in every field, with a valid work email.";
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
      okEl.textContent = "Thank you. We will email you an invite code. In the meantime, the demo is open.";
      okEl.hidden = false;
    } catch (err) {
      errorEl.textContent = err.message;
      button.disabled = false;
    }
  });
})();
