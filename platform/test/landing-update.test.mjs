// Layer 2 of the landing page (platform/landing/update/run.mjs): the parts that run without calling Claude.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { applyEdits, EDITABLE, MODELS, readEditable } from "../landing/update/run.mjs";

test("layer 2 may edit only the landing template and copy.mjs", () => {
  assert.deepEqual(Object.keys(EDITABLE).sort(), ["copy.mjs", "landing.template.html"]);
  const { errors } = applyEdits(readEditable(), [{ file: "../worker/index.mjs", find: "x", replace: "y", why: "" }]);
  assert.match(errors[0], /not a file you may edit/);
});

test("an edit applies only when its text occurs exactly once, and $ patterns stay literal", () => {
  const files = { "copy.mjs": "a = 1;\nb = 1;\n", "landing.template.html": "<p>Old line.</p>" };
  const ok = applyEdits(files, [{ file: "landing.template.html", find: "<p>Old line.</p>", replace: "<p>New $& line.</p>", why: "" }]);
  assert.deepEqual(ok.errors, []);
  assert.equal(ok.files["landing.template.html"], "<p>New $& line.</p>");
  assert.equal(files["landing.template.html"], "<p>Old line.</p>", "the originals are left untouched");
  assert.match(applyEdits(files, [{ file: "copy.mjs", find: " = 1;", replace: " = 2;", why: "" }]).errors[0], /occurs 2 times/);
  assert.match(applyEdits(files, [{ file: "copy.mjs", find: "c = 1;", replace: "", why: "" }]).errors[0], /occurs 0 times/);
});

test("layer 2 uses the low-cost models, and the workflow stays inside the landing files", () => {
  assert.equal(MODELS.triage, "claude-haiku-5-5");
  assert.equal(MODELS.writer, "claude-sonnet-5-5");
  const wf = readFileSync(new URL("../../.github/workflows/landing-update.yml", import.meta.url), "utf8");
  assert.match(wf, /paths-ignore:\s*\n\s*- "platform\/landing\/\*\*"/, "merging the update PR must not start another run");
  assert.match(wf, /grep -v '\^platform\/landing\/'/, "the job refuses to commit files outside platform/landing/");
  assert.doesNotMatch(wf, /pulls\/\$PR\/merge|gh pr merge/, "the job never merges");
});
