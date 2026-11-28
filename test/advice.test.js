const test = require("node:test");
const assert = require("node:assert/strict");
const { createAdvice } = require("../lib/advice");
const { normalizeProfile } = require("../server");

const profile = {
  location: "Delhi",
  commute: "car",
  home: "filter",
  household: "sensitive"
};

test("advice adapts commute, home setup, household needs, and location", () => {
  const advice = createAdvice(profile);
  const text = JSON.stringify(advice);

  assert.match(advice.greeting, /Delhi/);
  assert.match(text, /Combine errands/);
  assert.match(text, /HEPA air cleaner/);
  assert.match(text, /healthcare professional/);
  assert.match(text, /does not lower pollution outdoors/);
});

test("advice avoids claiming live readings and quantified impact", () => {
  const advice = createAdvice(profile);
  const text = JSON.stringify(advice);

  assert.match(advice.note, /not a live air-quality reading/);
  assert.match(text, /Exact pollution and health impacts vary/);
  assert.doesNotMatch(text, /\b\d+\s?%/);
});

test("profile validation rejects unknown values and strips markup from location", () => {
  assert.equal(normalizeProfile({ ...profile, commute: "plane" }), null);
  assert.equal(normalizeProfile({ ...profile, injected: true }), null);
  assert.equal(normalizeProfile({ ...profile, location: "<Delhi>" }).location, "Delhi");
});
