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
