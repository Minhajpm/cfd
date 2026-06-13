let weeks = [];
let sessionId = localStorage.getItem("ansysSessionId") || "";
let studentName = localStorage.getItem("ansysStudentName") || "";
const done = new Set();

const loginScreen = document.getElementById("loginScreen");
const app = document.getElementById("app");
const weeksRoot = document.getElementById("weeks");

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || "Request failed");
  return data;
}

function showApp() {
  loginScreen.hidden = true;
  app.hidden = false;
  document.getElementById("activeName").textContent = studentName;
}

function updateProgress() {
  const count = done.size;
  const pct = Math.round((count / weeks.length) * 100);
  document.getElementById("progressText").textContent = `${count} of ${weeks.length} weeks complete`;
  document.getElementById("progressFill").style.width = `${pct}%`;
}

function renderWeeks() {
  weeksRoot.innerHTML = "";
  let currentPhase = "";

  weeks.forEach(week => {
    if (week.phase !== currentPhase) {
      currentPhase = week.phase;
      const phase = document.createElement("div");
      phase.className = "phase-title";
      phase.textContent = currentPhase;
      weeksRoot.appendChild(phase);
    }

    const card = document.createElement("article");
    card.className = "week-card";
    card.dataset.week = week.id;
    card.innerHTML = `
      <div class="week-head">
        <div class="week-id">${week.id}</div>
        <div class="week-title">
          <h2>${week.title}</h2>
          <p>${week.sub}</p>
        </div>
        <div class="week-actions">
          <button class="btn open-btn" type="button">Open</button>
          <button class="btn done-btn" type="button">Complete</button>
        </div>
      </div>
      <div class="week-body">
        <p class="focus">${week.focus}</p>
        <div class="study-columns">
          <div>
            <h3>Topics</h3>
            <ul>${week.topics.map(topic => `<li>${topic}</li>`).join("")}</ul>
          </div>
          <div>
            <h3>Practice Tasks</h3>
            <ul>${week.tasks.map(task => `<li>${task}</li>`).join("")}</ul>
          </div>
          <div>
            <h3>Resources</h3>
            <div class="resource-list">${week.resources.map(resource => `<a href="${resource.url}" target="_blank" rel="noopener noreferrer">${resource.name}</a>`).join("")}</div>
          </div>
        </div>
        <div class="note-row">
          <textarea placeholder="Write your short study note for this week"></textarea>
          <button class="btn save-note-btn" type="button">Save Note</button>
        </div>
      </div>
    `;
    weeksRoot.appendChild(card);
  });
  updateProgress();
}

async function record(type, label, weekId = "", extra = {}) {
  if (!sessionId) return;
  try {
    await api("/api/activity", {
      method: "POST",
      body: JSON.stringify({ sessionId, type, label, weekId, ...extra })
    });
  } catch (error) {
    if (type !== "heartbeat") alert(error.message);
  }
}

function restoreSession(session) {
  done.clear();
  session.done.forEach(weekId => done.add(weekId));
  document.querySelectorAll(".week-card").forEach(card => {
    const weekId = card.dataset.week;
    const body = card.querySelector(".week-body");
    const openBtn = card.querySelector(".open-btn");
    const doneBtn = card.querySelector(".done-btn");
    const note = card.querySelector("textarea");

    if (session.opened.includes(weekId)) {
      body.classList.add("open");
      openBtn.textContent = "Close";
    }
    if (done.has(weekId)) {
      doneBtn.classList.add("complete");
      doneBtn.textContent = "Completed";
    }
    if (session.notes[weekId]) note.value = session.notes[weekId];
  });
  updateProgress();
}

document.getElementById("loginForm").addEventListener("submit", async event => {
  event.preventDefault();
  const message = document.getElementById("loginMessage");
  message.textContent = "";
  const name = document.getElementById("studentName").value.trim();

  try {
    const result = await api("/api/login", {
      method: "POST",
      body: JSON.stringify({ name })
    });
    sessionId = result.sessionId;
    studentName = result.name;
    localStorage.setItem("ansysSessionId", sessionId);
    localStorage.setItem("ansysStudentName", studentName);
    showApp();
  } catch (error) {
    message.textContent = error.message;
  }
});

document.getElementById("logoutBtn").addEventListener("click", async () => {
  if (sessionId) {
    await api("/api/logout", { method: "POST", body: JSON.stringify({ sessionId }) });
  }
  localStorage.removeItem("ansysSessionId");
  localStorage.removeItem("ansysStudentName");
  location.reload();
});

weeksRoot.addEventListener("click", async event => {
  const card = event.target.closest(".week-card");
  if (!card) return;
  const weekId = card.dataset.week;

  if (event.target.closest(".open-btn")) {
    const body = card.querySelector(".week-body");
    const isOpen = body.classList.toggle("open");
    event.target.textContent = isOpen ? "Close" : "Open";
    await record("open_week", `${isOpen ? "opened" : "closed"} ${weekId}`, weekId);
  }

  if (event.target.closest(".done-btn")) {
    if (done.has(weekId)) {
      done.delete(weekId);
      event.target.classList.remove("complete");
      event.target.textContent = "Complete";
      await record("uncomplete_week", `removed completion for ${weekId}`, weekId);
    } else {
      done.add(weekId);
      event.target.classList.add("complete");
      event.target.textContent = "Completed";
      await record("complete_week", `completed ${weekId}`, weekId);
    }
    updateProgress();
  }

  if (event.target.closest(".save-note-btn")) {
    const note = card.querySelector("textarea").value;
    await record("note", `saved study note for ${weekId}`, weekId, { note });
  }
});

weeksRoot.addEventListener("click", event => {
  const link = event.target.closest("a");
  const card = event.target.closest(".week-card");
  if (link && card) record("resource", `opened resource: ${link.textContent}`, card.dataset.week);
});

async function init() {
  const data = await api("/api/weeks");
  weeks = data.weeks;
  renderWeeks();
  if (sessionId && studentName) {
    try {
      const result = await api(`/api/session?sessionId=${encodeURIComponent(sessionId)}`);
      restoreSession(result.session);
      showApp();
    } catch {
      localStorage.removeItem("ansysSessionId");
      localStorage.removeItem("ansysStudentName");
      sessionId = "";
      studentName = "";
    }
  }
  setInterval(() => record("heartbeat", "student page active"), 30000);
}

init();
