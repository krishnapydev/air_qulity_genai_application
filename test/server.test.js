const test = require("node:test");
const assert = require("node:assert/strict");
const { createServer } = require("../server");

test("HTTP API serves the app and returns personalized local advice", async () => {
  const previousKey = process.env.OPENAI_API_KEY;
  delete process.env.OPENAI_API_KEY;
  const server = createServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}`;

  try {
    const page = await fetch(baseUrl);
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Make a clearer-air plan/);

    const favicon = await fetch(`${baseUrl}/favicon.ico`);
    assert.equal(favicon.status, 204);

    const response = await fetch(`${baseUrl}/api/advice`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        location: "Delhi",
        commute: "car",
        home: "filter",
        household: "sensitive"
      })
    });
    const result = await response.json();
    assert.equal(response.status, 200);
    assert.equal(result.source, "local");
    assert.match(result.advice.greeting, /Delhi/);
    assert.ok(result.advice.sections.length >= 3);

    const invalid = await fetch(`${baseUrl}/api/advice`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ commute: "unknown" })
    });
    assert.equal(invalid.status, 400);

    const oversized = await fetch(`${baseUrl}/api/advice`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: " ".repeat(9 * 1024)
    });
    assert.equal(oversized.status, 413);
  } finally {
    await new Promise((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
    if (previousKey === undefined) delete process.env.OPENAI_API_KEY;
    else process.env.OPENAI_API_KEY = previousKey;
  }
});
