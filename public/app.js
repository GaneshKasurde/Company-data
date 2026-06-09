const $ = (sel) => document.querySelector(sel);
const api = (path, opts = {}) =>
  fetch(`/api${path}`, {
    headers: opts.body && !(opts.body instanceof FormData) ? { "Content-Type": "application/json" } : {},
    ...opts,
  }).then(async (r) => {
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).error || r.statusText);
    return r.json();
  });

let state = { companies: [], current: null, view: "companies", tab: "overview" };

async function init() {
  const cfg = await api("/config");
  $("#dataDir").textContent = cfg.dataDir;
  await loadCompanies();
  bindNav();
  $("#search").addEventListener("input", onSearch);
  renderView();
}

function bindNav() {
  document.querySelectorAll(".nav-item").forEach((el) => {
    el.addEventListener("click", () => {
      const v = el.dataset.view;
      if (el.dataset.soon) {
        state.view = v;
        setActive(v);
        renderSoon(v);
        return;
      }
      state.view = v;
      setActive(v);
      renderView();
    });
  });
}
function setActive(v) {
  document.querySelectorAll(".nav-item").forEach((el) => el.classList.toggle("active", el.dataset.view === v));
  $("#pageTitle").textContent = ({
    dashboard: "Dashboard", companies: "Companies", documents: "KYC & Documents", settings: "Settings",
    leads: "Leads", services: "Service Requests", verification: "Verification",
    invoices: "Invoices", payments: "Payments", reports: "Reports",
  })[v] || v;
}

async function loadCompanies() {
  state.companies = await api("/companies");
}

function renderView() {
  if (state.view === "dashboard") return renderDashboard();
  if (state.view === "documents") return renderAllDocuments();
  if (state.view === "settings") return renderSettings();
  return renderCompanies();
}

function renderSoon(v) {
  $("#mainView").innerHTML = `
    <div class="card p-12 text-center">
      <div class="text-5xl mb-3">🚧</div>
      <h2 class="text-lg font-semibold mb-1">${$("#pageTitle").textContent}</h2>
      <p class="text-sm text-slate-500">This section isn't available in Local Edition yet — your local folder
      doesn't store this data type. Use the cloud app for ${$("#pageTitle").textContent.toLowerCase()}.</p>
    </div>`;
}

/* ---------- Dashboard ---------- */
function renderDashboard() {
  const totalCompanies = state.companies.length;
  let dirs = 0, sh = 0, files = 0;
  // Lightweight stats — peek into loaded list (full counts require detail fetch)
  $("#mainView").innerHTML = `
    <div class="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
      ${statCard("Companies", totalCompanies, "🏢")}
      ${statCard("Directors", "—", "👤")}
      ${statCard("Shareholders", "—", "👥")}
      ${statCard("Documents", "—", "📄")}
    </div>
    <div class="card p-5">
      <div class="flex items-center justify-between mb-4">
        <h3 class="font-semibold">Recent Companies</h3>
        <button class="btn btn-primary" onclick="state.view='companies';setActive('companies');renderView()">Go to Companies</button>
      </div>
      ${
        state.companies.length
          ? `<ul class="divide-y divide-slate-100">${state.companies.slice(0, 8).map((c) => `
              <li class="py-3 flex items-center justify-between">
                <div>
                  <div class="font-medium text-sm">${escapeHtml(c.name)}</div>
                  <div class="text-xs text-slate-500">${escapeHtml(c.cin || "No CIN")}</div>
                </div>
                <button class="btn btn-outline text-xs" onclick="jumpToCompany('${encodeURIComponent(c.name)}')">Open</button>
              </li>`).join("")}</ul>`
          : `<p class="text-sm text-slate-500">No companies yet. Create one from the Companies tab.</p>`
      }
    </div>`;
}
function statCard(label, value, icon) {
  return `<div class="stat-card">
    <div><div class="stat-label">${label}</div><div class="stat-value">${value}</div></div>
    <div class="text-2xl">${icon}</div>
  </div>`;
}
function jumpToCompany(en) {
  state.view = "companies"; setActive("companies"); renderView(); openCompany(en);
}

/* ---------- Companies list + detail ---------- */
function renderCompanies() {
  $("#mainView").innerHTML = `
    <div class="grid grid-cols-12 gap-6">
      <aside class="col-span-4 xl:col-span-3">
        <div class="card p-4">
          <div class="flex items-center justify-between mb-3">
            <h2 class="font-semibold text-sm">All Companies</h2>
            <button class="btn btn-primary text-xs" onclick="newCompany()">+ New</button>
          </div>
          <ul id="companyList" class="space-y-1"></ul>
        </div>
      </aside>
      <section class="col-span-8 xl:col-span-9" id="detail">
        <div class="card p-10 text-center text-slate-400">Select or create a company to begin.</div>
      </section>
    </div>`;
  renderCompanyList(state.companies);
  if (state.current) renderDetail();
}

function renderCompanyList(list) {
  const ul = $("#companyList");
  if (!ul) return;
  if (!list.length) {
    ul.innerHTML = `<li class="text-sm text-slate-400 px-2 py-4">No companies yet.</li>`;
    return;
  }
  ul.innerHTML = list.map((c) => `
    <li>
      <button onclick="openCompany('${encodeURIComponent(c.name)}')"
        class="w-full text-left px-3 py-2 rounded-md hover:bg-slate-100 ${state.current?.name === c.name ? "bg-indigo-50 text-indigo-700" : ""}">
        <div class="text-sm font-medium">${escapeHtml(c.name)}</div>
        ${c.cin ? `<div class="text-xs text-slate-500">${escapeHtml(c.cin)}</div>` : ""}
      </button>
    </li>`).join("");
}

async function newCompany() {
  const name = prompt("Company name:");
  if (!name) return;
  try {
    await api("/companies", { method: "POST", body: JSON.stringify({ name }) });
    await loadCompanies();
    renderCompanyList(state.companies);
    await openCompany(encodeURIComponent(name));
    toast("Company created.");
  } catch (e) { alert(e.message); }
}

async function openCompany(encName) {
  state.current = await api(`/companies/${encName}`);
  state.tab = "overview";
  renderCompanyList(state.companies);
  renderDetail();
}

function renderDetail() {
  const c = state.current;
  if (!c) return;
  const en = encodeURIComponent(c.name);
  $("#detail").innerHTML = `
    <div class="card mb-4">
      <div class="p-5 border-b border-slate-100 flex items-start justify-between">
        <div>
          <h2 class="text-xl font-semibold">${escapeHtml(c.name)}</h2>
          <p class="text-xs text-slate-500 mt-1">Folder: <code class="text-slate-700">${escapeHtml(c.name)}/</code></p>
        </div>
        <button class="btn btn-danger" onclick="deleteCompany('${en}')">Delete</button>
      </div>
      <div class="px-5 flex gap-2 border-b border-slate-100">
        ${["overview","directors","shareholders","documents"].map(t => `
          <div class="tab ${state.tab===t?'active':''}" onclick="setTab('${t}')">${t[0].toUpperCase()+t.slice(1)}
            ${t==='directors'?` <span class="text-xs text-slate-400">(${c.directors.length})</span>`:''}
            ${t==='shareholders'?` <span class="text-xs text-slate-400">(${c.shareholders.length})</span>`:''}
            ${t==='documents'?` <span class="text-xs text-slate-400">(${c.documents.length})</span>`:''}
          </div>`).join("")}
      </div>
      <div class="p-5" id="tabBody">${renderTab(c, en)}</div>
    </div>`;
}
function setTab(t) { state.tab = t; renderDetail(); }

function renderTab(c, en) {
  if (state.tab === "overview") {
    return `
      <div class="grid grid-cols-2 gap-3">
        ${fieldInput("CIN", "cin", c.cin)}
        ${fieldInput("Email", "email", c.email)}
        ${fieldInput("Mobile", "mobile", c.mobile)}
        ${fieldInput("Status", "status", c.status || "active")}
        ${fieldInput("Address", "address", c.address, true)}
        ${fieldInput("Notes", "notes", c.notes, true)}
      </div>
      <div class="mt-4 text-right">
        <button class="btn btn-primary" onclick="saveCompany('${en}')">Save changes</button>
      </div>`;
  }
  if (state.tab === "directors") return peopleList("Directors", c.directors, en);
  if (state.tab === "shareholders") return peopleList("Shareholders", c.shareholders, en);
  if (state.tab === "documents") {
    return `
      <div class="flex items-center justify-between mb-3">
        <h3 class="font-semibold text-sm">Company Documents</h3>
        <label class="btn btn-primary cursor-pointer">+ Upload
          <input type="file" class="hidden" multiple onchange="uploadFiles(event,'${en}','company')" />
        </label>
      </div>
      ${fileGrid(c.documents, c.name, "Documents/")}`;
  }
}

function peopleList(type, people, en) {
  return `
    <div class="flex items-center justify-between mb-3">
      <h3 class="font-semibold text-sm">${type}</h3>
      <button class="btn btn-primary text-xs" onclick="newPerson('${en}','${type}')">+ Add ${type.slice(0,-1)}</button>
    </div>
    ${people.length ? people.map(p => personCard(p, type, en)).join("") :
      `<p class="text-sm text-slate-400">No ${type.toLowerCase()} yet.</p>`}`;
}

function personCard(p, type, en) {
  const ep = encodeURIComponent(p.name);
  return `
    <div class="border border-slate-200 rounded-md p-4 mb-3">
      <div class="flex items-start justify-between">
        <h4 class="font-medium">${escapeHtml(p.name)}</h4>
        <div class="flex gap-2">
          <label class="btn btn-outline cursor-pointer text-xs">+ File
            <input type="file" class="hidden" multiple onchange="uploadFiles(event,'${en}','person','${type}','${ep}')" />
          </label>
          <button class="btn btn-danger text-xs" onclick="deletePerson('${en}','${type}','${ep}')">Delete</button>
        </div>
      </div>
      <div class="grid grid-cols-2 gap-2 mt-3">
        ${fieldInputPerson("DIN / ID", "din", p.din, type, ep)}
        ${fieldInputPerson("PAN", "pan", p.pan, type, ep)}
        ${fieldInputPerson("DOB", "dob", p.dob, type, ep)}
        ${fieldInputPerson("Mobile", "mobile", p.mobile, type, ep)}
        ${fieldInputPerson("Email", "email", p.email, type, ep)}
        ${fieldInputPerson("Address", "address", p.address, type, ep, true)}
      </div>
      <div class="mt-3 text-right">
        <button class="btn btn-primary text-xs" onclick="savePerson('${en}','${type}','${ep}')">Save</button>
      </div>
      ${p.files?.length ? `<div class="mt-4">${fileGrid(p.files, decodeURIComponent(en), `${type}/${p.name}/`)}</div>` : ""}
    </div>`;
}

function fieldInput(label, key, val = "", wide = false) {
  return `<div class="${wide ? "col-span-2" : ""}">
    <label>${label}</label>
    <input data-key="${key}" value="${escapeAttr(val ?? "")}" />
  </div>`;
}
function fieldInputPerson(label, key, val = "", type, ep, wide = false) {
  return `<div class="${wide ? "col-span-2" : ""}">
    <label>${label}</label>
    <input data-person="${type}|${ep}" data-key="${key}" value="${escapeAttr(val ?? "")}" />
  </div>`;
}

function fileGrid(files, company, prefix) {
  if (!files?.length) return `<p class="text-sm text-slate-400">No files.</p>`;
  const en = encodeURIComponent(company);
  return `<ul class="grid grid-cols-2 gap-2">${files.map(f => {
    const rel = encodeURIComponent(prefix + f);
    return `<li class="flex items-center justify-between text-sm border border-slate-200 rounded px-3 py-2">
      <a href="/api/companies/${en}/file?path=${rel}" target="_blank" class="text-indigo-600 hover:underline truncate">${escapeHtml(f)}</a>
      <button class="text-red-500 text-xs" onclick="deleteFile('${en}','${rel}')">✕</button>
    </li>`;
  }).join("")}</ul>`;
}

/* ---------- All-documents view ---------- */
async function renderAllDocuments() {
  $("#mainView").innerHTML = `<div class="card p-5"><h3 class="font-semibold mb-3">All Company Documents</h3><div id="docList" class="space-y-4 text-sm text-slate-500">Loading…</div></div>`;
  const out = [];
  for (const c of state.companies) {
    const detail = await api(`/companies/${encodeURIComponent(c.name)}`);
    if (detail.documents?.length) out.push({ company: c.name, files: detail.documents });
  }
  $("#docList").innerHTML = out.length
    ? out.map(g => `<div><div class="font-medium text-slate-800 mb-2">${escapeHtml(g.company)}</div>${fileGrid(g.files, g.company, "Documents/")}</div>`).join("")
    : `<p>No documents yet.</p>`;
}

/* ---------- Settings ---------- */
function renderSettings() {
  $("#mainView").innerHTML = `
    <div class="card p-6 max-w-xl">
      <h3 class="font-semibold mb-3">Local Storage Settings</h3>
      <p class="text-sm text-slate-600 mb-4">Your data is stored at:</p>
      <code class="block bg-slate-100 rounded p-3 text-xs break-all">${$("#dataDir").textContent}</code>
      <p class="text-sm text-slate-600 mt-4">To change the location, stop the server and restart with:</p>
      <pre class="bg-slate-900 text-slate-100 rounded p-3 text-xs mt-2 overflow-x-auto">DATA_DIR=/your/path npm run dev</pre>
      <p class="text-xs text-slate-500 mt-4">Storage capacity: limited only by your PC's free disk space.</p>
    </div>`;
}

/* ---------- Actions ---------- */
async function saveCompany(en) {
  const body = {};
  document.querySelectorAll('#tabBody input[data-key]').forEach(i => body[i.dataset.key] = i.value);
  await api(`/companies/${en}`, { method: "PUT", body: JSON.stringify(body) });
  await loadCompanies(); await openCompany(en); toast("Saved.");
}
async function deleteCompany(en) {
  if (!confirm("Delete this entire company folder from disk?")) return;
  await api(`/companies/${en}`, { method: "DELETE" });
  state.current = null;
  await loadCompanies(); renderCompanies(); toast("Deleted.");
}
async function newPerson(en, type) {
  const personName = prompt(`${type.slice(0, -1)} name:`);
  if (!personName) return;
  await api(`/companies/${en}/people`, { method: "POST", body: JSON.stringify({ type, personName }) });
  await openCompany(en);
}
async function savePerson(en, type, ep) {
  const body = {};
  document.querySelectorAll(`#tabBody input[data-person="${type}|${ep}"]`).forEach(i => body[i.dataset.key] = i.value);
  await api(`/companies/${en}/people/${type}/${ep}`, { method: "PUT", body: JSON.stringify(body) });
  await openCompany(en); toast("Saved.");
}
async function deletePerson(en, type, ep) {
  if (!confirm("Delete this person's folder?")) return;
  await api(`/companies/${en}/people/${type}/${ep}`, { method: "DELETE" });
  await openCompany(en);
}
async function uploadFiles(ev, en, scope, type, person) {
  const files = ev.target.files;
  if (!files?.length) return;
  const fd = new FormData();
  fd.append("scope", scope);
  if (type) fd.append("type", type);
  if (person) fd.append("person", decodeURIComponent(person));
  for (const f of files) fd.append("files", f);
  await api(`/companies/${en}/upload`, { method: "POST", body: fd });
  await openCompany(en); toast("Uploaded.");
}
async function deleteFile(en, relEncoded) {
  if (!confirm("Delete this file?")) return;
  await api(`/companies/${en}/file?path=${relEncoded}`, { method: "DELETE" });
  await openCompany(en);
}

/* ---------- Search ---------- */
let searchTimer;
function onSearch(e) {
  clearTimeout(searchTimer);
  const q = e.target.value.trim();
  searchTimer = setTimeout(async () => {
    if (state.view !== "companies") { state.view = "companies"; setActive("companies"); renderView(); }
    if (!q) return renderCompanyList(state.companies);
    const results = await api(`/search?q=${encodeURIComponent(q)}`);
    const grouped = {};
    for (const r of results) { grouped[r.company] = grouped[r.company] || { name: r.company, hits: [] }; grouped[r.company].hits.push(r); }
    const list = Object.values(grouped);
    const ul = $("#companyList"); if (!ul) return;
    ul.innerHTML = list.length ? list.map(c => `<li>
      <button onclick="openCompany('${encodeURIComponent(c.name)}')" class="w-full text-left px-3 py-2 rounded hover:bg-slate-100">
        <div class="text-sm font-medium">${escapeHtml(c.name)}</div>
        <div class="text-xs text-slate-500">${c.hits.map(h => h.kind==="company"?"company":h.kind==="person"?`${h.type.slice(0,-1)}: ${escapeHtml(h.person)}`:`file: ${escapeHtml(h.file)}`).join(" · ")}</div>
      </button></li>`).join("") : `<li class="text-sm text-slate-400 px-2 py-4">No matches.</li>`;
  }, 200);
}

/* ---------- utils ---------- */
function escapeHtml(s) { return String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function escapeAttr(s) { return escapeHtml(s).replace(/"/g, "&quot;"); }
function toast(msg) {
  const t = document.createElement("div");
  t.textContent = msg;
  t.className = "fixed bottom-4 right-4 bg-slate-900 text-white text-sm px-3 py-2 rounded shadow";
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 1500);
}

init().catch(e => alert("Failed to start: " + e.message));
