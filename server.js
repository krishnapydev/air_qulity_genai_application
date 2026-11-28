const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const { createAdvice } = require("./lib/advice");

const root = path.join(__dirname, "public");
const port = Number(process.env.PORT) || 3000;
const allowedProfileFields = new Set(["location", "commute", "home", "household"]);
const contentTypes = {
  ".css": "text/css; charset=utf-8",
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8"
};
const MAX_BODY_BYTES = 8 * 1024;
const MAX_AI_RESPONSE_BYTES = 12 * 1024;

function sendJson(res, status, value) {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" });
  res.end(JSON.stringify(value));
}

function readJson(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on("data", (chunk) => {
      if (tooLarge) return;
      size += chunk.length;
      if (size > MAX_BODY_BYTES) {
        tooLarge = true;
        reject(Object.assign(new Error("Request body is too large"), { status: 413 }));
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => {
      if (tooLarge) return;
      try {
        resolve(JSON.parse(Buffer.concat(chunks).toString("utf8")));
      } catch {
        reject(Object.assign(new Error("Request body must be valid JSON"), { status: 400 }));
      }
    });
    req.on("error", reject);
  });
}

function normalizeProfile(value) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return null;
  }
  if (Object.keys(value).some((key) => !allowedProfileFields.has(key))) {
    return null;
  }
  if (typeof value.location !== "string" || value.location.length > 100) {
    return null;
  }
  if (!["transit", "walk", "carpool", "car"].includes(value.commute)) {
    return null;
  }
  if (!["filter", "windows"].includes(value.home)) {
    return null;
  }
  if (!["general", "sensitive"].includes(value.household)) {
    return null;
  }
  return {
    location: value.location.replace(/[<>]/g, "").trim(),
    commute: value.commute,
    home: value.home,
    household: value.household
  };
}

async function generateWithAI(profile) {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  const baseUrl = (process.env.OPENAI_BASE_URL || "https://api.openai.com/v1").replace(/\/+$/, "");
  const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
  const response = await fetch(`${baseUrl}/chat/completions`, {
    method: "POST",
    headers: {
      authorization: "Bearer " + apiKey,
      "content-type": "application/json"
    },
    body: JSON.stringify({
      model,
      temperature: 0.4,
      messages: [
        {
          role: "system",
          content: "You are a cautious, practical assistant for families dealing with urban air pollution and winter smog. Return concise JSON only with keys greeting (string), summary (string), sections (array of {title: string, items: array of {action: string, impact: string}}), and note (string). Include low-emission daily routines, indoor particle reduction, and sustainable alternatives. Tailor advice to the supplied location and household profile, but never invent live AQI, local services, measurements, or quantified health/pollution impacts. Explain the likely direct impact and uncertainty for every recommendation. Do not diagnose or prescribe; recommend local official advisories and professional advice for health concerns. Keep steps practical and distinguish indoor air improvements from outdoor emissions."
        },
        {
          role: "user",
          content: JSON.stringify(profile)
        }
      ],
      response_format: { type: "json_object" }
    }),
    signal: AbortSignal.timeout(15000)
  });
  if (!response.ok) throw new Error(`AI provider returned ${response.status}`);
  const text = await response.text();
  if (Buffer.byteLength(text) > MAX_AI_RESPONSE_BYTES) throw new Error("AI response is too large");
  const payload = JSON.parse(text);
  const content = payload.choices?.[0]?.message?.content;
  if (typeof content !== "string") throw new Error("AI provider returned an invalid response");
  const advice = JSON.parse(content);
  if (
    typeof advice.greeting !== "string" ||
    typeof advice.summary !== "string" ||
    typeof advice.note !== "string" ||
    !Array.isArray(advice.sections) ||
    advice.sections.some((section) =>
      typeof section.title !== "string" ||
      !Array.isArray(section.items) ||
      section.items.some((item) => typeof item.action !== "string" || typeof item.impact !== "string")
    )
  ) {
    throw new Error("AI provider returned an invalid advice format");
  }
  return advice;
}

function createServer() {
  return http.createServer(async (req, res) => {
    if (req.method === "GET" && req.url === "/favicon.ico") {
      res.writeHead(204);
      res.end();
      return;
    }
    if (req.method === "POST" && req.url === "/api/advice") {
      let raw;
      try {
        raw = await readJson(req);
      } catch (error) {
        if (!res.headersSent && !res.destroyed) sendJson(res, error.status || 400, { error: error.message });
        return;
      }
      const profile = normalizeProfile(raw);
      if (!profile) {
        sendJson(res, 400, { error: "Please provide a valid location, commute, home setup, and household type." });
        return;
      }
      try {
        const advice = await generateWithAI(profile);
        sendJson(res, 200, { advice: advice || createAdvice(profile), source: advice ? "ai" : "local" });
      } catch {
        sendJson(res, 200, { advice: createAdvice(profile), source: "local", notice: "AI is unavailable right now, so this plan uses the built-in guidance." });
      }
      return;
    }

    if (req.method !== "GET" && req.method !== "HEAD") {
      sendJson(res, 405, { error: "Method not allowed" });
      return;
    }
    const pathname = req.url === "/" ? "/index.html" : req.url.split("?")[0];
    if (!["/index.html", "/styles.css", "/app.js"].includes(pathname)) {
      sendJson(res, 404, { error: "Not found" });
      return;
    }
    const filePath = path.join(root, pathname);
    fs.readFile(filePath, (error, content) => {
      if (error) {
        sendJson(res, 404, { error: "Not found" });
        return;
      }
      res.writeHead(200, {
        "content-type": contentTypes[path.extname(filePath)],
        "x-content-type-options": "nosniff",
        "content-security-policy": "default-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'"
      });
      res.end(req.method === "HEAD" ? undefined : content);
    });
  });
}

if (require.main === module) {
  createServer().listen(port, () => {
    console.log(`Air quality assistant listening on http://localhost:${port}`);
  });
}

module.exports = { createServer, normalizeProfile };
