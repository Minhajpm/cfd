const table = document.getElementById("studentTable");
const eventsRoot = document.getElementById("events");
const metrics = document.getElementById("metrics");

function time(ts) {
  return new Date(ts).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
}

function minutes(start, end) {
  return Math.max(0, Math.round((end - start) / 60000));
}

async function loadMonitor() {
  const response = await fetch("/api/admin", { cache: "no-store" });
  const data = await response.json();
  const active = data.sessions.filter(session => session.active);
  const completed = data.sessions.reduce((sum, session) => sum + session.done.length, 0);

  metrics.innerHTML = `
    <div class="metric"><b>${active.length}</b><span>Active now</span></div>
    <div class="metric"><b>${data.sessions.length}</b><span>Total logins</span></div>
    <div class="metric"><b>${completed}</b><span>Weeks completed</span></div>
    <div class="metric"><b>${data.events.length}</b><span>Recent events</span></div>
  `;

  table.innerHTML = data.sessions.length ? data.sessions.map(session => `
    <div class="student-row">
      <div><strong>${session.name}</strong><br><small>${session.active ? "Active" : "Logged out"}</small></div>
      <div>${session.done.length}/${data.weeks.length}<br><small>complete</small></div>
      <div>${session.clicks}<br><small>actions</small></div>
      <div>${minutes(session.startedAt, session.lastSeen)} min<br><small>last ${time(session.lastSeen)}</small></div>
    </div>
  `).join("") : "<p>No student logins yet.</p>";

  eventsRoot.innerHTML = data.events.length ? data.events.map(event => `
    <div class="event">
      <strong>${event.name}</strong> ${event.label}
      ${event.weekId ? `<small> | ${event.weekId}</small>` : ""}
      <br><small>${time(event.ts)}</small>
    </div>
  `).join("") : "<p>No activity recorded yet.</p>";
}

document.getElementById("refreshBtn").addEventListener("click", loadMonitor);

document.getElementById("resetBtn").addEventListener("click", async () => {
  if (!confirm("Clear all server monitoring data?")) return;
  await fetch("/api/reset", { method: "POST" });
  await loadMonitor();
});

loadMonitor();
setInterval(loadMonitor, 5000);
