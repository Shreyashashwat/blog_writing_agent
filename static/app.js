const form = document.querySelector("#workflow-form");
const topicInput = document.querySelector("#topic");
const charCount = document.querySelector("#char-count");
const submitButton = document.querySelector("#submit-button");
const results = document.querySelector("#results");
const runBadge = document.querySelector("#run-badge");
const runStatus = document.querySelector("#run-status");
const executionFlow = document.querySelector("#execution-flow");
const flowCount = document.querySelector("#flow-count");
const flowCaption = document.querySelector("#flow-caption");
const agentTimeline = document.querySelector("#agent-timeline");
const finalCard = document.querySelector("#final-card");
const finalDraft = document.querySelector("#final-draft");
const finalDecision = document.querySelector("#final-decision");
const revisionCount = document.querySelector("#revision-count");
const modelName = document.querySelector("#model-name");
const copyButton = document.querySelector("#copy-button");
const readerDialog = document.querySelector("#reader-dialog");
const readerOpenButton = document.querySelector("#reader-open");
const readerCloseButton = document.querySelector("#reader-close");
const readerContent = document.querySelector("#reader-content");
const readerTopic = document.querySelector("#reader-topic");
const readerCopyButton = document.querySelector("#reader-copy");

const agentDetails = {
  writer: {
    title: "Writer",
    description: "Created the first draft",
    marker: "01",
  },
  reviewer: {
    title: "Reviewer",
    description: "Checked the draft and decided what happens next",
    marker: "02",
  },
  reviser: {
    title: "Reviser",
    description: "Applied the reviewer’s feedback",
    marker: "03",
  },
};

function updateCharCount() {
  charCount.textContent = `${topicInput.value.length} / ${topicInput.maxLength}`;
}

function makeElement(tagName, className, text) {
  const element = document.createElement(tagName);
  if (className) element.className = className;
  if (text !== undefined) element.textContent = text;
  return element;
}

function renderAgentEvent(event, index) {
  const details = agentDetails[event.agent];
  if (!details) return;

  const card = makeElement("article", "agent-card");
  card.style.setProperty("--step-index", index);

  const marker = makeElement("div", "agent-marker", details.marker);
  const content = makeElement("div", "agent-content");
  const heading = makeElement("div", "agent-card-heading");
  const titleGroup = makeElement("div", "agent-title-group");
  const title = makeElement("h3", "", details.title);
  const description = makeElement("p", "agent-description", details.description);

  titleGroup.append(title, description);
  heading.append(titleGroup);

  if (event.agent === "reviewer") {
    const passed = event.decision === "PASS";
    heading.append(
      makeElement(
        "span",
        `decision-badge ${passed ? "is-pass" : "is-revise"}`,
        passed ? "Approved" : "Revision requested",
      ),
    );
    content.append(heading);
    if (event.feedback) {
      content.append(makeElement("p", "feedback-text", event.feedback));
    } else {
      content.append(makeElement("p", "feedback-text", "No changes needed."));
    }
  } else {
    const draft = event.draft || "No draft text was returned.";
    heading.append(
      makeElement("span", "character-count", `${draft.length.toLocaleString()} chars`),
    );
    const disclosure = document.createElement("details");
    disclosure.className = "agent-draft-disclosure";
    disclosure.append(
      makeElement("summary", "", "Read full draft"),
      makeElement("div", "agent-draft", draft),
    );
    content.append(heading, disclosure);
  }

  card.append(marker, content);
  return card;
}

function renderExecutionFlow(events) {
  executionFlow.replaceChildren();

  events.forEach((event, index) => {
    const title = agentDetails[event.agent]?.title;
    if (!title) return;

    const step = makeElement("div", `flow-step flow-${event.agent}`);
    step.style.setProperty("--step-index", index);
    if (event.agent === "reviewer") {
      step.classList.add(event.decision === "PASS" ? "flow-pass" : "flow-revision");
    }

    const marker = makeElement("span", "flow-step-marker", String(index + 1).padStart(2, "0"));
    const name = makeElement("span", "flow-step-name", title);
    const state = event.agent === "reviewer"
      ? event.decision
      : event.agent === "reviser"
        ? `Revision ${event.revision_count}`
        : "Draft";

    step.append(marker, makeElement("span", "flow-step-copy"));
    step.lastElementChild.append(name, makeElement("span", "flow-step-state", state));
    executionFlow.append(step);

    if (index < events.length - 1) {
      const link = makeElement(
        "span",
        `flow-link ${event.agent === "reviser" ? "is-loop" : ""}`,
        event.agent === "reviser" ? "↶" : "→",
      );
      link.setAttribute("aria-hidden", "true");
      executionFlow.append(link);
    }
  });

  const steps = events.length;
  flowCount.textContent = `${steps} ${steps === 1 ? "STEP" : "STEPS"}`;
  if (steps === 0) {
    flowCaption.textContent = "The workflow completed without returning agent events.";
    return;
  }

  const revisions = events.filter((event) => event.agent === "reviser").length;
  const outcome = events.at(-1)?.decision === "PASS"
    ? "The reviewer approved the draft."
    : "The revision limit was reached.";
  flowCaption.textContent = `${revisions} ${revisions === 1 ? "revision" : "revisions"} · ${outcome}`;
}

function setLoading(isLoading) {
  submitButton.disabled = isLoading;
  form.setAttribute("aria-busy", String(isLoading));
  submitButton.classList.toggle("is-loading", isLoading);
  submitButton.querySelector(".button-label").textContent = isLoading
    ? "Working on it"
    : "Create my draft";
}

function displayError(message) {
  runBadge.textContent = "ERROR";
  runBadge.className = "run-badge is-error";
  runStatus.textContent = message;
  runStatus.classList.add("is-error");
}

async function copyDraft(button) {
  try {
    await navigator.clipboard.writeText(finalDraft.textContent);
    button.classList.add("is-copied");
    button.querySelector("span").textContent = "Copied";
    window.setTimeout(() => {
      button.classList.remove("is-copied");
      button.querySelector("span").textContent = "Copy draft";
    }, 1800);
  } catch {
    runStatus.textContent = "Clipboard access is unavailable in this browser.";
  }
}

function openReader() {
  readerTopic.textContent = topicInput.value.trim();
  readerContent.textContent = finalDraft.textContent;
  readerContent.scrollTop = 0;
  readerDialog.showModal();
  readerContent.focus();
}

for (const chip of document.querySelectorAll(".topic-chip")) {
  chip.addEventListener("click", () => {
    topicInput.value = chip.dataset.topic;
    updateCharCount();
    topicInput.focus();
  });
}

topicInput.addEventListener("input", updateCharCount);
copyButton.addEventListener("click", () => copyDraft(copyButton));
readerCopyButton.addEventListener("click", () => copyDraft(readerCopyButton));
readerOpenButton.addEventListener("click", openReader);
readerCloseButton.addEventListener("click", () => readerDialog.close());

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const topic = topicInput.value.trim();
  if (!topic) {
    topicInput.focus();
    runStatus.textContent = "Add a topic before starting the agents.";
    return;
  }

  results.hidden = false;
  finalCard.hidden = true;
  agentTimeline.replaceChildren();
  runBadge.textContent = "IN PROGRESS";
  runBadge.className = "run-badge is-running";
  runStatus.className = "run-status";
  runStatus.textContent = "The writer and reviewer are working through your topic...";
  executionFlow.replaceChildren();
  flowCount.textContent = "RUNNING";
  flowCaption.textContent = "The writer drafts first; the reviewer can send it back for another pass.";
  setLoading(true);

  try {
    const response = await fetch("/api/run", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ topic }),
    });
    const result = await response.json();

    if (!response.ok) {
      throw new Error(result.detail || "The workflow request failed.");
    }
    if (!Array.isArray(result.events) || typeof result.final_answer !== "string") {
      throw new Error("The server returned an unexpected workflow response.");
    }

    renderExecutionFlow(result.events);
    result.events.forEach((item, index) => {
      const card = renderAgentEvent(item, index);
      if (card) agentTimeline.append(card);
    });

    finalDraft.textContent = result.final_answer;
    finalDecision.textContent = result.final_decision === "PASS" ? "Approved" : "Needs another pass";
    finalDecision.className = `decision-badge ${result.final_decision === "PASS" ? "is-pass" : "is-revise"}`;
    revisionCount.textContent = result.revision_count;
    modelName.textContent = `${result.provider} · ${result.model}`;
    finalCard.hidden = false;

    runBadge.textContent = "COMPLETE";
    runBadge.className = "run-badge is-complete";
    runStatus.textContent = `Finished reviewing “${topic}”.`;
  } catch (error) {
    displayError(error instanceof Error ? error.message : "The workflow request failed.");
  } finally {
    setLoading(false);
  }
});

updateCharCount();