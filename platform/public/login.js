(function () {
  const $ = (sel) => document.querySelector(sel);
  const signin = $("#form-signin");
  const signup = $("#form-signup");
  const tabSignin = $("#tab-signin");
  const tabSignup = $("#tab-signup");

  function showTab(which) {
    const isSignin = which === "signin";
    signin.hidden = !isSignin;
    signup.hidden = isSignin;
    tabSignin.setAttribute("aria-selected", String(isSignin));
    tabSignup.setAttribute("aria-selected", String(!isSignin));
  }
  tabSignin.addEventListener("click", () => showTab("signin"));
  tabSignup.addEventListener("click", () => showTab("signup"));
  if (location.hash === "#create") showTab("signup");

  // The sector question only applies to a company.
  signup.addEventListener("change", () => {
    const kind = signup.elements.kind.value;
    $("#orgname-label").textContent = kind === "pe" ? "Firm name" : "Company name";
    $("#sector-field").hidden = kind === "pe";
  });

  async function post(path, body) {
    const res = await fetch(path, {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    let data = {};
    try { data = await res.json(); } catch { /* keep empty */ }
    if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
    return data;
  }

  function wire(form, errorEl, path, toBody) {
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = form.querySelector("button[type=submit]");
      errorEl.textContent = "";
      button.disabled = true;
      try {
        await post(path, toBody(form.elements));
        location.assign("/");
      } catch (err) {
        errorEl.textContent = err.message;
        button.disabled = false;
      }
    });
  }

  // Demo-only mode has no workspaces. The server also lists the demo passwords while they are the public defaults.
  fetch("/api/health", { credentials: "same-origin" })
    .then((r) => r.json())
    .then((info) => {
      if (info.mode === "demo-only") {
        tabSignup.hidden = true;
        showTab("signin");
      }
      const passwords = info.demoPasswords;
      if (!passwords) {
        // A private DEMO_PASSWORD secret replaces the public defaults, so the printed ones would be wrong.
        for (const line of document.querySelectorAll("[data-password-for]")) line.hidden = true;
        return;
      }
      for (const line of document.querySelectorAll("[data-password-for]")) {
        const pw = passwords[line.dataset.passwordFor];
        if (!pw) continue;
        line.querySelector("strong").textContent = pw;
        line.hidden = false;
      }
      for (const btn of document.querySelectorAll(".demo-fill")) {
        const pw = passwords[btn.dataset.email];
        if (!pw) continue;
        btn.hidden = false;
        btn.addEventListener("click", () => {
          signin.elements.email.value = btn.dataset.email;
          signin.elements.password.value = pw;
          showTab("signin");
          signin.elements.password.focus();
        });
      }
    })
    .catch(() => { /* the page still works without the hints */ });

  wire(signin, $("#signin-error"), "/api/login", (f) => ({ email: f.email.value, password: f.password.value }));
  wire(signup, $("#signup-error"), "/api/signup", (f) => ({
    kind: f.kind.value,
    orgName: f.orgName.value,
    sector: f.sector.value,
    email: f.email.value,
    password: f.password.value,
    inviteCode: f.inviteCode.value,
  }));
})();
