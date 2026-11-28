const form = document.querySelector("#plan-form");
const results = document.querySelector("#results");

function addText(parent, tag, text, className) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  parent.append(element);
  return element;
}

function renderAdvice(payload) {
  const advice = payload.advice;
  results.replaceChildren();

  const heading = document.createElement("div");
  heading.className = "plan-heading";
  const titleGroup = document.createElement("div");
  addText(titleGroup, "p", "YOUR CLEAR-AIR PLAN", "eyebrow");
  addText(titleGroup, "h2", advice.greeting);
  heading.append(titleGroup);
  addText(heading, "span", payload.source === "ai" ? "AI tailored" : "Ready now", "source-badge");
  results.append(heading);

  if (payload.notice) addText(results, "p", payload.notice, "notice");
  addText(results, "p", advice.summary, "plan-summary");

  for (const section of advice.sections) {
    const sectionElement = document.createElement("section");
    sectionElement.className = "advice-section";
    addText(sectionElement, "h3", section.title);
    for (const item of section.items) {
      const itemElement = document.createElement("div");
      itemElement.className = "advice-item";
      const dot = document.createElement("span");
      dot.className = "advice-dot";
      dot.setAttribute("aria-hidden", "true");
      const text = document.createElement("div");
      addText(text, "p", item.action, "advice-action");
      addText(text, "p", `Why it helps: ${item.impact}`, "advice-impact");
      itemElement.append(dot, text);
      sectionElement.append(itemElement);
    }
    results.append(sectionElement);
  }
  addText(results, "p", advice.note, "plan-note");
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const button = form.querySelector("button");
  const data = new FormData(form);
  const profile = Object.fromEntries(data.entries());
  const previousLabel = button.querySelector("span").textContent;
  button.disabled = true;
  button.querySelector("span").textContent = "Putting your plan together…";
  results.setAttribute("aria-busy", "true");

  try {
    const response = await fetch("/api/advice", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(profile)
    });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error || "We couldn't create your plan.");
    renderAdvice(payload);
  } catch (error) {
    results.replaceChildren();
    const message = document.createElement("div");
    message.className = "empty-state";
    addText(message, "h2", "We couldn't reach the assistant.");
    addText(message, "p", `${error.message} Please try again in a moment.`, "error-message");
    results.append(message);
  } finally {
    button.disabled = false;
    button.querySelector("span").textContent = previousLabel;
    results.setAttribute("aria-busy", "false");
  }
});
