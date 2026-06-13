const http = require("http");
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");

const PORT = Number(process.env.PORT || 3000);
const ROOT = __dirname;
const PUBLIC = path.join(ROOT, "public");
const DATA_FILE = path.join(ROOT, "monitor-data.json");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8"
};

const weeks = [
  {
    id: "W01",
    phase: "Theory and Meshing",
    title: "Fluid Mechanics and CFD Foundations",
    sub: "Governing equations, turbulence, discretization",
    focus: "Understand what Fluent is solving before starting the software.",
    topics: ["Fluid properties", "Reynolds number", "Continuity and Navier-Stokes", "Finite Volume Method", "Boundary conditions", "RANS turbulence models"],
    tasks: ["Calculate Reynolds number for Baja cooling airflow at 60 km/h.", "Write one paragraph explaining inlet, outlet, wall, and symmetry boundaries.", "Compare k-epsilon and k-omega SST in simple words."],
    resources: [
      { name: "Ansys Fluent introduction", url: "https://innovationspace.ansys.com/product/intro-to-ansys-fluent/" },
      { name: "NPTEL CFD course", url: "https://nptel.ac.in/courses/112105045" },
      { name: "CFD Online turbulence wiki", url: "https://www.cfd-online.com/Wiki/Turbulence_modeling" }
    ]
  },
  {
    id: "W02",
    phase: "Theory and Meshing",
    title: "Meshing Quality and Boundary Layers",
    sub: "Structured, unstructured, y+, inflation layers",
    focus: "Learn to judge whether a mesh is trustworthy.",
    topics: ["Structured and unstructured mesh", "Skewness", "Aspect ratio", "Orthogonality", "Inflation layers", "First cell height and y+"],
    tasks: ["Mesh a simple duct.", "Keep skewness below 0.85.", "Estimate first cell height for a target y+."],
    resources: [
      { name: "Ansys meshing fundamentals", url: "https://www.ansys.com/content/dam/web/academic/education-resources/resources/intro-meshing-papitmdien24.pdf" },
      { name: "SimScale meshing guide", url: "https://www.simscale.com/docs/simulation-setup/meshing/" }
    ]
  },
  {
    id: "W03",
    phase: "ANSYS Fluent Simulations",
    title: "Internal Flow in Fluent",
    sub: "Pipe, duct, restrictor, pressure drop",
    focus: "Build confidence in a complete Fluent setup.",
    topics: ["Workbench to Fluent workflow", "Velocity inlet", "Pressure outlet", "Residuals", "Pressure drop", "Mass flow curve"],
    tasks: ["Run a duct flow case.", "Plot pressure drop.", "Record residual and mass imbalance checks."],
    resources: [
      { name: "Ansys SimCafe", url: "https://innovationspace.ansys.com/courses/course-category/simcafe/" },
      { name: "Baja SAE", url: "https://www.bajasae.net/" }
    ]
  },
  {
    id: "W04",
    phase: "ANSYS Fluent Simulations",
    title: "External Flow and Cooling",
    sub: "Drag, radiator flow, heat transfer",
    focus: "Connect CFD outputs to vehicle decisions.",
    topics: ["External domain sizing", "Blockage", "Drag coefficient", "Porous radiator model", "Fan boundary", "Duct comparison"],
    tasks: ["Run frontal flow at 60 km/h.", "Extract drag coefficient.", "Compare two radiator duct angles."],
    resources: [
      { name: "Ansys heat transfer course", url: "https://www.ansys.com/training-center/course-catalog/fluids/ansys-fluent-heat-transfer-modeling" },
      { name: "ParaView CFD", url: "https://www.paraview.org/computational-fluid-dynamics/" }
    ]
  },
  {
    id: "W05",
    phase: "Validation",
    title: "Mesh Independence and Validation",
    sub: "GCI, Richardson extrapolation, confidence",
    focus: "Make simulation results defensible.",
    topics: ["Mesh independence", "Grid Convergence Index", "Verification vs validation", "Uncertainty", "Report evidence", "ParaView plots"],
    tasks: ["Run coarse, medium, and fine meshes.", "Compare a key result.", "Write a short validation note."],
    resources: [
      { name: "NASA CFD validation", url: "https://www.grc.nasa.gov/www/wind/valid/tutorial/overview.html" },
      { name: "OpenFOAM user guide", url: "https://www.openfoam.com/documentation/user-guide" }
    ]
  },
  {
    id: "W06",
    phase: "Capstone",
    title: "Baja SAE CFD Study",
    sub: "Full workflow, report, presentation",
    focus: "Complete one usable team CFD deliverable.",
    topics: ["Choose a CFD target", "Clean CAD", "Mesh quality", "Turbulence choice", "Design comparison", "Technical report"],
    tasks: ["Finish one Baja CFD case.", "Prepare a 4-6 page report.", "Present findings in 5 minutes."],
    resources: [
      { name: "Ansys Student", url: "https://www.ansys.com/academic/students/ansys-student" },
      { name: "SAE style guide", url: "https://www.sae.org/binaries/content/assets/cm/content/participate/author/styles.pdf" }
    ]
  }
];

function emptyState() {
  return { sessions: {}, events: [] };
}

function loadState() {
  try {
    return JSON.parse(fs.readFileSync(DATA_FILE, "utf8"));
  } catch {
    return emptyState();
  }
}

function saveState(state) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(state, null, 2));
}

function json(res, code, body) {
  res.writeHead(code, { "Content-Type": MIME[".json"], "Cache-Control": "no-store" });
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let raw = "";
    req.on("data", chunk => {
      raw += chunk;
      if (raw.length > 1_000_000) req.destroy();
    });
    req.on("end", () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (error) {
        reject(error);
      }
    });
    req.on("error", reject);
  });
}

function cleanName(value) {
  return String(value || "").trim().replace(/\s+/g, " ").slice(0, 60);
}

function findActiveByName(state, name) {
  const lower = name.toLowerCase();
  return Object.values(state.sessions).find(session => session.name.toLowerCase() === lower && session.active);
}

function logEvent(state, session, type, label, weekId = "") {
  session.lastSeen = Date.now();
  state.events.unshift({
    id: crypto.randomUUID(),
    sessionId: session.id,
    name: session.name,
    type,
    label,
    weekId,
    ts: Date.now()
  });
  state.events = state.events.slice(0, 300);
}

async function handleApi(req, res, pathname) {
  const state = loadState();

  if (req.method === "GET" && pathname === "/api/weeks") {
    return json(res, 200, { weeks });
  }

  if (req.method === "POST" && pathname === "/api/login") {
    const body = await readBody(req);
    const name = cleanName(body.name);
    if (!name) return json(res, 400, { error: "Enter your name." });

    const existing = findActiveByName(state, name);
    if (existing) {
      return json(res, 409, { error: `${name} is already logged in. Ask the student to log out first.` });
    }

    const session = {
      id: crypto.randomUUID(),
      name,
      active: true,
      startedAt: Date.now(),
      lastSeen: Date.now(),
      opened: [],
      done: [],
      clicks: 0,
      notes: {}
    };
    state.sessions[session.id] = session;
    logEvent(state, session, "login", "logged in");
    saveState(state);
    return json(res, 200, { sessionId: session.id, name: session.name });
  }

  if (req.method === "GET" && pathname === "/api/session") {
    const url = new URL(req.url, `http://${req.headers.host}`);
    const session = state.sessions[String(url.searchParams.get("sessionId") || "")];
    if (!session || !session.active) return json(res, 401, { error: "Session is not active." });
    return json(res, 200, { session });
  }

  if (req.method === "POST" && pathname === "/api/activity") {
    const body = await readBody(req);
    const session = state.sessions[String(body.sessionId || "")];
    if (!session || !session.active) return json(res, 401, { error: "Session is not active." });

    const type = String(body.type || "activity").slice(0, 40);
    const weekId = String(body.weekId || "").slice(0, 10);
    const label = String(body.label || type).slice(0, 160);
    session.clicks += type === "heartbeat" ? 0 : 1;

    if (type === "open_week" && weekId && !session.opened.includes(weekId)) session.opened.push(weekId);
    if (type === "complete_week" && weekId && !session.done.includes(weekId)) session.done.push(weekId);
    if (type === "uncomplete_week" && weekId) session.done = session.done.filter(id => id !== weekId);
    if (type === "note" && weekId) session.notes[weekId] = String(body.note || "").slice(0, 1000);

    logEvent(state, session, type, label, weekId);
    saveState(state);
    return json(res, 200, { ok: true, session });
  }

  if (req.method === "POST" && pathname === "/api/logout") {
    const body = await readBody(req);
    const session = state.sessions[String(body.sessionId || "")];
    if (session) {
      session.active = false;
      logEvent(state, session, "logout", "logged out");
      saveState(state);
    }
    return json(res, 200, { ok: true });
  }

  if (req.method === "GET" && pathname === "/api/admin") {
    const sessions = Object.values(state.sessions).sort((a, b) => b.lastSeen - a.lastSeen);
    return json(res, 200, { weeks, sessions, events: state.events.slice(0, 120) });
  }

  if (req.method === "POST" && pathname === "/api/reset") {
    saveState(emptyState());
    return json(res, 200, { ok: true });
  }

  return json(res, 404, { error: "Not found" });
}

function serveFile(res, filePath) {
  if (!filePath.startsWith(PUBLIC)) {
    res.writeHead(403);
    return res.end("Forbidden");
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404);
      return res.end("Not found");
    }
    res.writeHead(200, { "Content-Type": MIME[path.extname(filePath)] || "application/octet-stream" });
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://${req.headers.host}`);
    if (url.pathname.startsWith("/api/")) return handleApi(req, res, url.pathname);

    let filePath = url.pathname === "/" ? path.join(PUBLIC, "index.html") : path.join(PUBLIC, url.pathname);
    if (url.pathname === "/admin") filePath = path.join(PUBLIC, "admin.html");
    serveFile(res, path.normalize(filePath));
  } catch (error) {
    json(res, 500, { error: error.message });
  }
});

server.listen(PORT, () => {
  console.log(`ANSYS learning website running at http://localhost:${PORT}`);
  console.log(`Monitor page: http://localhost:${PORT}/admin`);
});
