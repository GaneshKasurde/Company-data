const express = require("express");
const cors = require("cors");
const multer = require("multer");
const path = require("path");
const fs = require("fs");
const fsp = require("fs/promises");
const os = require("os");
const { v4: uuidv4 } = require("uuid");

const PORT = process.env.PORT || 5173;
const DATA_DIR =
  process.env.DATA_DIR || path.join(os.homedir(), "FormaFlow-Data");

fs.mkdirSync(DATA_DIR, { recursive: true });
console.log(`\nFormaFlow Local — data folder: ${DATA_DIR}\n`);

const app = express();
app.use(cors({
  origin: ['http://localhost:5173', 'http://localhost:5174', 'http://127.0.0.1:5173', 'http://127.0.0.1:5174']
}));
app.use(express.json({ limit: "10mb" }));

// Serve production build if available, else fallback to public/
const clientDist = path.join(__dirname, "client", "dist");
const publicDir = path.join(__dirname, "public");
if (fs.existsSync(clientDist)) {
  app.use(express.static(clientDist));
} else {
  app.use(express.static(publicDir));
}

// ---------- helpers ----------
const safeName = (s) =>
  String(s || "").trim().replace(/[\\/:*?"<>|]+/g, "_").slice(0, 120);

const companyDir = (name) => path.join(DATA_DIR, safeName(name));
const personDir = (company, type, person) =>
  path.join(companyDir(company), type, safeName(person));
const docsDir = (company) => path.join(companyDir(company), "Documents");
const kycDir = (company) => path.join(companyDir(company), "KYC");
const workflowDir = (company) => path.join(companyDir(company), "Workflow");

const SYS_DIRS = ['leads', 'clients', 'service-requests', 'invoices', 'payments', 'users', 'forms', 'audit', 'verification'];

async function readJson(p, fallback = null) {
  try {
    return JSON.parse(await fsp.readFile(p, "utf8"));
  } catch {
    return fallback;
  }
}

async function writeJson(p, data) {
  await fsp.mkdir(path.dirname(p), { recursive: true });
  await fsp.writeFile(p, JSON.stringify(data, null, 2), "utf8");
}

async function listDirs(p) {
  try {
    const entries = await fsp.readdir(p, { withFileTypes: true });
    return entries.filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    return [];
  }
}

async function listFiles(p) {
  try {
    const entries = await fsp.readdir(p, { withFileTypes: true });
    return entries.filter((e) => e.isFile()).map((e) => e.name);
  } catch {
    return [];
  }
}

function assertInDataDir(p) {
  const resolved = path.resolve(p);
  if (!resolved.startsWith(path.resolve(DATA_DIR) + path.sep) && resolved !== path.resolve(DATA_DIR)) {
    throw new Error("Path escapes data directory");
  }
  return resolved;
}

// ---------- entity CRUD helpers ----------
async function listEntities(entity) {
  const dir = path.join(DATA_DIR, entity);
  const files = await listFiles(dir);
  const items = [];
  for (const f of files) {
    if (f.endsWith('.json')) {
      const data = await readJson(path.join(dir, f));
      if (data) items.push(data);
    }
  }
  const sortKey = entity === 'audit' ? 'timestamp' : 'createdAt';
  return items.sort((a, b) => ((a[sortKey] || '') > (b[sortKey] || '') ? -1 : 1));
}

async function getEntity(entity, id) {
  return readJson(path.join(DATA_DIR, entity, `${id}.json`));
}

async function createEntity(entity, data) {
  const id = uuidv4();
  const now = new Date().toISOString();
  const record = { id, ...data, createdAt: now, updatedAt: now };
  await writeJson(path.join(DATA_DIR, entity, `${id}.json`), record);
  return record;
}

async function updateEntity(entity, id, data) {
  const existing = await getEntity(entity, id);
  if (!existing) return null;
  const updated = { ...existing, ...data, id: existing.id, updatedAt: new Date().toISOString() };
  await writeJson(path.join(DATA_DIR, entity, `${id}.json`), updated);
  return updated;
}

async function deleteEntity(entity, id) {
  const p = assertInDataDir(path.join(DATA_DIR, entity, `${id}.json`));
  await fsp.rm(p, { force: true });
}

async function logAudit(action, entity, entityId, userId, details) {
  try {
    await createEntity('audit', {
      action, entity, entityId,
      userId: userId || 'system',
      details: details || {},
      timestamp: new Date().toISOString()
    });
  } catch (e) {
    console.error('Audit log error:', e.message);
  }
}

async function findPersonInCompany(company, type, id) {
  const typeDir = path.join(companyDir(company), type);
  if (!fs.existsSync(typeDir)) return null;
  for (const pd of await listDirs(typeDir)) {
    const dp = path.join(typeDir, pd, "details.json");
    const details = await readJson(dp);
    if (details && (details.id === id || pd === id)) {
      return { dir: path.join(typeDir, pd), details, personDirName: pd };
    }
  }
  return null;
}

// ========== CONFIG ==========
app.get("/api/config", (_req, res) => {
  res.json({ dataDir: DATA_DIR, platform: process.platform });
});

// ========== COMPANIES ==========
app.get("/api/companies", async (_req, res) => {
  try {
    const names = await listDirs(DATA_DIR);
    const out = [];
    for (const name of names) {
      if (SYS_DIRS.includes(name)) continue;
      const meta = await readJson(path.join(companyDir(name), "company.json"));
      // FILTER OUT converted companies - they should only show in Clients
      if (meta && meta.status !== 'converted_to_client') {
        out.push({ name, ...meta });
      }
    }
    out.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    res.json(out);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/companies", async (req, res) => {
  try {
    const { name: bodyName, proposedName1, ...rest } = req.body || {};
    const name = bodyName || proposedName1;
    if (!name || !name.trim()) return res.status(400).json({ error: "name required" });
    const dir = companyDir(name);
    if (fs.existsSync(dir)) return res.status(409).json({ error: "Company already exists" });
    await fsp.mkdir(path.join(dir, "Directors"), { recursive: true });
    await fsp.mkdir(path.join(dir, "Shareholders"), { recursive: true });
    await fsp.mkdir(path.join(dir, "Documents"), { recursive: true });
    await fsp.mkdir(path.join(dir, "KYC"), { recursive: true });
    await fsp.mkdir(path.join(dir, "Workflow"), { recursive: true });
    const meta = { name: name.trim(), createdAt: new Date().toISOString(), ...rest };
    await writeJson(path.join(dir, "company.json"), meta);
    await logAudit('create', 'company', safeName(name.trim()), rest.createdBy, { name: name.trim() });
    res.status(201).json(meta);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/companies/:name", async (req, res) => {
  try {
    const { name } = req.params;
    if (SYS_DIRS.includes(name)) return res.status(404).json({ error: "Not found" });
    const dir = companyDir(name);
    if (!fs.existsSync(dir)) return res.status(404).json({ error: "Not found" });
    const meta = await readJson(path.join(dir, "company.json"));
    if (!meta) return res.status(404).json({ error: "Not found" });

    const directors = [];
    for (const p of await listDirs(path.join(dir, "Directors"))) {
      const details = await readJson(path.join(dir, "Directors", p, "details.json"));
      if (details) {
        const files = await listFiles(path.join(dir, "Directors", p));
        directors.push({ ...details, files: files.filter((f) => f !== "details.json") });
      }
    }

    const shareholders = [];
    for (const p of await listDirs(path.join(dir, "Shareholders"))) {
      const details = await readJson(path.join(dir, "Shareholders", p, "details.json"));
      if (details) {
        const files = await listFiles(path.join(dir, "Shareholders", p));
        shareholders.push({ ...details, files: files.filter((f) => f !== "details.json") });
      }
    }

    const documents = [];
    for (const f of await listFiles(path.join(dir, "KYC"))) {
      if (f.endsWith('.json')) {
        const doc = await readJson(path.join(dir, "KYC", f));
        if (doc) documents.push(doc);
      }
    }

    const uploadedFiles = await listFiles(docsDir(name));

    const workflow = [];
    for (const f of await listFiles(path.join(dir, "Workflow"))) {
      if (f.endsWith('.json')) {
        const stage = await readJson(path.join(dir, "Workflow", f));
        if (stage) workflow.push(stage);
      }
    }
    workflow.sort((a, b) => ((a.createdAt || '') > (b.createdAt || '') ? 1 : -1));

    const allSR = await listEntities('service-requests');
    const serviceRequests = allSR.filter(sr => sr.companyId === name);

    // Get verification status for this company
    const allVerifications = await listEntities('verification');
    const companyVerifications = allVerifications.filter(v => v.companyName === name);
    const verificationStatus = {
      total: companyVerifications.length,
      verified: companyVerifications.filter(v => v.status === 'verified').length,
      pending: companyVerifications.filter(v => v.status === 'pending').length,
      rejected: companyVerifications.filter(v => v.status === 'rejected').length,
      allVerified: companyVerifications.length > 0 && companyVerifications.every(v => v.status === 'verified')
    };

    res.json({ ...meta, directors, shareholders, documents, uploadedFiles, serviceRequests, workflow, verificationStatus, verifications: companyVerifications });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/companies/:name", async (req, res) => {
  try {
    const { name } = req.params;
    const dir = companyDir(name);
    if (!fs.existsSync(dir)) return res.status(404).json({ error: "Not found" });
    const existing = await readJson(path.join(dir, "company.json"));
    if (!existing) return res.status(404).json({ error: "Not found" });
    const updated = { ...existing, ...req.body, name: existing.name || name, updatedAt: new Date().toISOString() };
    await writeJson(path.join(dir, "company.json"), updated);
    await logAudit('update', 'company', name, req.body.updatedBy, { changes: Object.keys(req.body) });
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/companies/:name", async (req, res) => {
  try {
    const { name } = req.params;
    const dir = assertInDataDir(companyDir(name));
    await fsp.rm(dir, { recursive: true, force: true });
    await logAudit('delete', 'company', name, req.query.userId, {});
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== DIRECTORS ==========
app.get("/api/companies/:name/directors", async (req, res) => {
  try {
    const { name } = req.params;
    const dir = path.join(companyDir(name), "Directors");
    if (!fs.existsSync(dir)) return res.json([]);
    const directors = [];
    for (const p of await listDirs(dir)) {
      const details = await readJson(path.join(dir, p, "details.json"));
      if (details) {
        const files = await listFiles(path.join(dir, p));
        let dirFiles = files.filter((f) => f !== "details.json");
        const shDir = path.join(companyDir(name), "Shareholders", p);
        if (fs.existsSync(shDir)) {
          const shFiles = await listFiles(shDir);
          for (const f of shFiles) {
            if (f !== "details.json" && !dirFiles.includes(f)) dirFiles.push(f);
          }
        }
        directors.push({ ...details, files: dirFiles });
      }
    }
    res.json(directors);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/companies/:name/directors", async (req, res) => {
  try {
    const { name } = req.params;
    const { directorName, ...rest } = req.body || {};
    if (!directorName || !directorName.trim()) return res.status(400).json({ error: "directorName required" });
    const dir = companyDir(name);
    if (!fs.existsSync(dir)) return res.status(404).json({ error: "Company not found" });
    const pd = path.join(dir, "Directors", safeName(directorName));
    await fsp.mkdir(pd, { recursive: true });
    const id = uuidv4();
    const details = { id, directorName: directorName.trim(), createdAt: new Date().toISOString(), ...rest };
    await writeJson(path.join(pd, "details.json"), details);
    await logAudit('create', 'director', id, rest.createdBy, { directorName, company: name });
    res.status(201).json(details);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/companies/:name/directors/:id", async (req, res) => {
  try {
    const { name, id } = req.params;
    const found = await findPersonInCompany(name, "Directors", id);
    if (!found) return res.status(404).json({ error: "Director not found" });
    const updated = { ...found.details, ...req.body, id: found.details.id, updatedAt: new Date().toISOString() };
    await writeJson(path.join(found.dir, "details.json"), updated);
    await logAudit('update', 'director', id, req.body.updatedBy, { company: name });
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/companies/:name/directors/:id", async (req, res) => {
  try {
    const { name, id } = req.params;
    const found = await findPersonInCompany(name, "Directors", id);
    if (!found) return res.status(404).json({ error: "Director not found" });
    const fullDir = assertInDataDir(found.dir);
    await fsp.rm(fullDir, { recursive: true, force: true });
    await logAudit('delete', 'director', id, req.query.userId, { company: name });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== SHAREHOLDERS ==========
app.get("/api/companies/:name/shareholders", async (req, res) => {
  try {
    const { name } = req.params;
    const dir = path.join(companyDir(name), "Shareholders");
    if (!fs.existsSync(dir)) return res.json([]);
    const shareholders = [];
    for (const p of await listDirs(dir)) {
      const details = await readJson(path.join(dir, p, "details.json"));
      if (details) {
        const files = await listFiles(path.join(dir, p));
        let shFiles = files.filter((f) => f !== "details.json");
        const dirDir = path.join(companyDir(name), "Directors", p);
        if (fs.existsSync(dirDir)) {
          const dirFiles = await listFiles(dirDir);
          for (const f of dirFiles) {
            if (f !== "details.json" && !shFiles.includes(f)) shFiles.push(f);
          }
        }
        shareholders.push({ ...details, files: shFiles });
      }
    }
    res.json(shareholders);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/companies/:name/shareholders", async (req, res) => {
  try {
    const { name } = req.params;
    const { name: shName, shareholderName, ...rest } = req.body || {};
    const personName = shareholderName || shName;
    if (!personName || !personName.trim()) return res.status(400).json({ error: "name required" });
    const dir = companyDir(name);
    if (!fs.existsSync(dir)) return res.status(404).json({ error: "Company not found" });
    const pd = path.join(dir, "Shareholders", safeName(personName));
    await fsp.mkdir(pd, { recursive: true });
    const id = uuidv4();
    const details = { id, name: personName.trim(), createdAt: new Date().toISOString(), ...rest };
    await writeJson(path.join(pd, "details.json"), details);
    await logAudit('create', 'shareholder', id, rest.createdBy, { name: personName, company: name });
    res.status(201).json(details);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/companies/:name/shareholders/:id", async (req, res) => {
  try {
    const { name, id } = req.params;
    const found = await findPersonInCompany(name, "Shareholders", id);
    if (!found) return res.status(404).json({ error: "Shareholder not found" });
    const updated = { ...found.details, ...req.body, id: found.details.id, updatedAt: new Date().toISOString() };
    await writeJson(path.join(found.dir, "details.json"), updated);
    await logAudit('update', 'shareholder', id, req.body.updatedBy, { company: name });
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/companies/:name/shareholders/:id", async (req, res) => {
  try {
    const { name, id } = req.params;
    const found = await findPersonInCompany(name, "Shareholders", id);
    if (!found) return res.status(404).json({ error: "Shareholder not found" });
    const fullDir = assertInDataDir(found.dir);
    await fsp.rm(fullDir, { recursive: true, force: true });
    await logAudit('delete', 'shareholder', id, req.query.userId, { company: name });
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== KYC DOCUMENTS ==========
app.get("/api/companies/:name/documents", async (req, res) => {
  try {
    const { name } = req.params;
    const dir = kycDir(name);
    const docs = [];
    for (const f of await listFiles(dir)) {
      if (f.endsWith('.json')) {
        const doc = await readJson(path.join(dir, f));
        if (doc) docs.push(doc);
      }
    }
    res.json(docs);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/companies/:name/documents", async (req, res) => {
  try {
    const { name } = req.params;
    const { docType, status, ...rest } = req.body || {};
    if (!docType || !docType.trim()) return res.status(400).json({ error: "docType required" });
    const dir = companyDir(name);
    if (!fs.existsSync(dir)) return res.status(404).json({ error: "Company not found" });
    const id = uuidv4();
    const safeType = safeName(docType);
    const doc = { id, docType: docType.trim(), status: status || 'pending', ...rest, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    await writeJson(path.join(kycDir(name), `${safeType}-${id}.json`), doc);
    await logAudit('create', 'document', id, rest.createdBy, { docType, company: name });
    
    // AUTO-CREATE VERIFICATION RECORD when document is uploaded
    if (status && status.toLowerCase() === 'uploaded') {
      await createEntity('verification', {
        documentId: id,
        companyName: name,
        docType: docType.trim(),
        status: 'pending',
        verifier: '',
        remarks: 'Auto-created on document upload',
      });
      await logAudit('auto-create', 'verification', id, 'system', { docType, company: name });
    }
    
    res.status(201).json(doc);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/companies/:name/documents/:id", async (req, res) => {
  try {
    const { name, id } = req.params;
    const dir = kycDir(name);
    for (const f of await listFiles(dir)) {
      if (!f.endsWith('.json')) continue;
      const doc = await readJson(path.join(dir, f));
      if (doc && doc.id === id) {
        const updated = { ...doc, ...req.body, id, updatedAt: new Date().toISOString() };
        await writeJson(path.join(dir, f), updated);
        await logAudit('update', 'document', id, req.body.updatedBy, { company: name });
        
        // AUTO-CREATE VERIFICATION RECORD when document status is updated to Uploaded
        const newStatus = req.body.status || updated.status;
        if (newStatus && (newStatus.toLowerCase() === 'uploaded')) {
          // Check if verification already exists for this document
          const allVerifications = await listEntities('verification');
          const existingVerification = allVerifications.find(v => v.documentId === id);
          
          if (!existingVerification) {
            await createEntity('verification', {
              documentId: id,
              companyName: name,
              docType: updated.docType || 'Unknown Document',
              status: 'pending',
              verifier: '',
              remarks: 'Auto-created on document update',
            });
            await logAudit('auto-create', 'verification', id, 'system', { docType: updated.docType, company: name });
          }
        }
        
        return res.json(updated);
      }
    }
    res.status(404).json({ error: "Document not found" });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/companies/:name/documents/:id", async (req, res) => {
  try {
    const { name, id } = req.params;
    const dir = kycDir(name);
    for (const f of await listFiles(dir)) {
      if (!f.endsWith('.json')) continue;
      const doc = await readJson(path.join(dir, f));
      if (doc && doc.id === id) {
        const fp = assertInDataDir(path.join(dir, f));
        await fsp.rm(fp, { force: true });
        await logAudit('delete', 'document', id, req.query.userId, { company: name });
        return res.json({ ok: true });
      }
    }
    res.status(404).json({ error: "Document not found" });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== WORKFLOW ==========
app.get("/api/companies/:name/workflow", async (req, res) => {
  try {
    const { name } = req.params;
    const dir = workflowDir(name);
    const stages = [];
    for (const f of await listFiles(dir)) {
      if (f.endsWith('.json')) {
        const stage = await readJson(path.join(dir, f));
        if (stage) stages.push(stage);
      }
    }
    stages.sort((a, b) => ((a.createdAt || '') > (b.createdAt || '') ? 1 : -1));
    res.json(stages);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/companies/:name/workflow", async (req, res) => {
  try {
    const { name } = req.params;
    const { stageName, assignee, dueDate, remarks, ...rest } = req.body || {};
    if (!stageName || !stageName.trim()) return res.status(400).json({ error: "stageName required" });
    const dir = companyDir(name);
    if (!fs.existsSync(dir)) return res.status(404).json({ error: "Company not found" });
    const id = uuidv4();
    const stage = { id, stageName: stageName.trim(), assignee, dueDate, remarks, status: 'pending', ...rest, createdAt: new Date().toISOString(), updatedAt: new Date().toISOString() };
    await writeJson(path.join(workflowDir(name), `${id}.json`), stage);
    await logAudit('create', 'workflow', id, rest.createdBy, { stageName, company: name });
    res.status(201).json(stage);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/companies/:name/workflow/:stageId", async (req, res) => {
  try {
    const { name, stageId } = req.params;
    const dir = workflowDir(name);
    const fp = path.join(dir, `${stageId}.json`);
    if (!fs.existsSync(fp)) return res.status(404).json({ error: "Stage not found" });
    const existing = await readJson(fp);
    const updated = { ...existing, ...req.body, id: stageId, updatedAt: new Date().toISOString() };
    if (req.body.status === 'completed' && !updated.completedDate) {
      updated.completedDate = new Date().toISOString();
    }
    await writeJson(fp, updated);
    await logAudit('update', 'workflow', stageId, req.body.updatedBy, { company: name });
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== FILE UPLOADS ==========
const upload = multer({
  storage: multer.diskStorage({
    destination: (req, _file, cb) => {
      try {
        const { name } = req.params;
        const { scope, type, person } = req.body;
        let dir;
        if (scope === "company") dir = docsDir(name);
        else if (scope === "kyc") dir = kycDir(name);
        else if (scope === "person" && ["Directors", "Shareholders"].includes(type) && person)
          dir = personDir(name, type, person);
        else throw new Error("bad scope/type/person");
        assertInDataDir(dir);
        fs.mkdirSync(dir, { recursive: true });
        cb(null, dir);
      } catch (e) {
        cb(e);
      }
    },
    filename: (_req, file, cb) => cb(null, safeName(file.originalname)),
  }),
  limits: { fileSize: 50 * 1024 * 1024 },
});

app.post("/api/companies/:name/upload", upload.array("files", 20), (req, res) => {
  res.json({ uploaded: (req.files || []).map((f) => f.filename) });
});

app.get("/api/companies/:name/file", (req, res) => {
  try {
    const rel = String(req.query.path || "");
    const full = assertInDataDir(path.join(companyDir(req.params.name), rel));
    if (!fs.existsSync(full)) return res.status(404).end();
    res.sendFile(full);
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

app.delete("/api/companies/:name/file", async (req, res) => {
  try {
    const rel = String(req.query.path || "");
    const full = assertInDataDir(path.join(companyDir(req.params.name), rel));
    await fsp.rm(full, { force: true });
    res.json({ ok: true });
  } catch (e) {
    res.status(400).json({ error: e.message });
  }
});

// ========== LEADS ==========
app.get("/api/leads", async (_req, res) => {
  try {
    const leads = await listEntities('leads');
    res.json(leads);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/leads", async (req, res) => {
  try {
    const { leadName, ...rest } = req.body || {};
    if (!leadName || !leadName.trim()) return res.status(400).json({ error: "leadName required" });
    const lead = await createEntity('leads', { leadName: leadName.trim(), ...rest, status: rest.status || 'new' });
    await logAudit('create', 'lead', lead.id, rest.createdBy, { leadName });
    res.status(201).json(lead);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/leads/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await updateEntity('leads', id, req.body);
    if (!updated) return res.status(404).json({ error: "Lead not found" });
    await logAudit('update', 'lead', id, req.body.updatedBy, { changes: Object.keys(req.body) });
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/leads/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await getEntity('leads', id);
    if (!existing) return res.status(404).json({ error: "Lead not found" });
    await deleteEntity('leads', id);
    await logAudit('delete', 'lead', id, req.query.userId, {});
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/leads/:id/convert", async (req, res) => {
  try {
    const { id } = req.params;
    const lead = await getEntity('leads', id);
    if (!lead) return res.status(404).json({ error: "Lead not found" });
    if (lead.status === 'converted') return res.status(409).json({ error: "Lead already converted" });
    const client = await createEntity('clients', {
      clientName: lead.leadName,
      mobile: lead.mobile,
      email: lead.email,
      clientType: 'individual',
      assignedExecutive: lead.assignedExecutive || '',
      status: 'active',
      convertedFromLead: id,
      leadSource: lead.source || '',
      serviceInterested: lead.serviceInterested || '',
      ...req.body
    });
    await updateEntity('leads', id, { status: 'converted', convertedAt: new Date().toISOString() });
    await logAudit('convert', 'lead', id, req.body.createdBy, { clientId: client.id });
    res.status(201).json({ lead: { ...lead, status: 'converted' }, client });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== CLIENTS ==========
app.get("/api/clients", async (_req, res) => {
  try {
    const clients = await listEntities('clients');
    res.json(clients);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/clients", async (req, res) => {
  try {
    const { clientName, ...rest } = req.body || {};
    if (!clientName || !clientName.trim()) return res.status(400).json({ error: "clientName required" });
    const client = await createEntity('clients', { clientName: clientName.trim(), ...rest, status: rest.status || 'active' });
    await logAudit('create', 'client', client.id, rest.createdBy, { clientName });
    res.status(201).json(client);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/clients/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await updateEntity('clients', id, req.body);
    if (!updated) return res.status(404).json({ error: "Client not found" });
    await logAudit('update', 'client', id, req.body.updatedBy, { changes: Object.keys(req.body) });
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/clients/:id/revert", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await getEntity('clients', id);
    if (!existing) return res.status(404).json({ error: "Client not found" });
    const companyName = existing.convertedFromCompany;
    if (!companyName) return res.status(400).json({ error: "Client is not linked to a company" });

    const companyMeta = await readJson(path.join(companyDir(companyName), 'company.json'));
    if (companyMeta) {
      const restored = { ...companyMeta };
      delete restored.status;
      delete restored.convertedAt;
      delete restored.convertedClientId;
      restored.revertedFromClientAt = new Date().toISOString();
      restored.revertedFromClientId = id;
      await writeJson(path.join(companyDir(companyName), 'company.json'), restored);
    }

    await deleteEntity('clients', id);
    await logAudit('revert', 'client', id, req.body?.userId, {
      companyName,
      restored: true,
    });

    res.json({
      ok: true,
      companyName,
      message: `Client reverted. "${companyName}" restored to Company Info.`
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/clients/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await getEntity('clients', id);
    if (!existing) return res.status(404).json({ error: "Client not found" });
    await deleteEntity('clients', id);
    await logAudit('delete', 'client', id, req.query.userId, {});
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/clients/:id/archive", async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await updateEntity('clients', id, { status: 'archived', archivedAt: new Date().toISOString() });
    if (!updated) return res.status(404).json({ error: "Client not found" });
    await logAudit('archive', 'client', id, req.body.updatedBy, {});
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Get single client by ID
app.get("/api/clients/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const client = await getEntity('clients', id);
    if (!client) return res.status(404).json({ error: "Client not found" });
    res.json(client);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Get client services
app.get("/api/clients/:id/services", async (req, res) => {
  try {
    const { id } = req.params;
    const client = await getEntity('clients', id);
    if (!client) return res.status(404).json({ error: "Client not found" });
    res.json(client.services || []);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Get client documents
app.get("/api/clients/:id/documents", async (req, res) => {
  try {
    const { id } = req.params;
    const client = await getEntity('clients', id);
    if (!client) return res.status(404).json({ error: "Client not found" });
    res.json(client.documents || []);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Get client directors
app.get("/api/clients/:id/directors", async (req, res) => {
  try {
    const { id } = req.params;
    const client = await getEntity('clients', id);
    if (!client) return res.status(404).json({ error: "Client not found" });
    res.json(client.directors || []);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Get client shareholders
app.get("/api/clients/:id/shareholders", async (req, res) => {
  try {
    const { id } = req.params;
    const client = await getEntity('clients', id);
    if (!client) return res.status(404).json({ error: "Client not found" });
    res.json(client.shareholders || []);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Get client payments
app.get("/api/clients/:id/payments", async (req, res) => {
  try {
    const { id } = req.params;
    const client = await getEntity('clients', id);
    if (!client) return res.status(404).json({ error: "Client not found" });
    res.json(client.payments || []);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Get client workflow
app.get("/api/clients/:id/workflow", async (req, res) => {
  try {
    const { id } = req.params;
    const client = await getEntity('clients', id);
    if (!client) return res.status(404).json({ error: "Client not found" });
    res.json(client.workflow || []);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// Sync client data from company (utility endpoint to fix missing data)
app.post("/api/clients/:id/sync-from-company", async (req, res) => {
  try {
    const { id } = req.params;
    const client = await getEntity('clients', id);
    if (!client) return res.status(404).json({ error: "Client not found" });
    
    const companyName = client.convertedFromCompany;
    if (!companyName) return res.status(400).json({ error: "Client was not converted from a company" });
    
    // Collect directors data
    const directors = [];
    const directorsPath = path.join(companyDir(companyName), "Directors");
    if (fs.existsSync(directorsPath)) {
      const directorFolders = await listDirs(directorsPath);
      for (const dirName of directorFolders) {
        const detailsPath = path.join(directorsPath, dirName, "details.json");
        if (fs.existsSync(detailsPath)) {
          const dirDetails = await readJson(detailsPath);
          // Get all files in director folder
          const dirFiles = await listFiles(path.join(directorsPath, dirName));
          dirDetails.files = dirFiles.filter(f => f !== 'details.json');
          directors.push(dirDetails);
        }
      }
    }
    
    // Collect shareholders data
    const shareholders = [];
    const shareholdersPath = path.join(companyDir(companyName), "Shareholders");
    if (fs.existsSync(shareholdersPath)) {
      const shareholderFolders = await listDirs(shareholdersPath);
      for (const shName of shareholderFolders) {
        const detailsPath = path.join(shareholdersPath, shName, "details.json");
        if (fs.existsSync(detailsPath)) {
          const shDetails = await readJson(detailsPath);
          // Get all files in shareholder folder
          const shFiles = await listFiles(path.join(shareholdersPath, shName));
          shDetails.files = shFiles.filter(f => f !== 'details.json');
          shareholders.push(shDetails);
        }
      }
    }
    
    // Collect KYC documents data
    const documents = [];
    const kycPath = kycDir(companyName);
    if (fs.existsSync(kycPath)) {
      const files = await listFiles(kycPath);
      // Get all verifications for this company
      const allVerifications = await listEntities('verification');
      const companyVerifications = allVerifications.filter(v => v.companyName === companyName);
      
      for (const fileName of files) {
        // Get verification status for this document
        const docVerification = companyVerifications.find(v => 
          v.documentName === fileName || v.documentId === fileName
        );
        documents.push({
          name: fileName,
          documentName: fileName,
          status: docVerification?.status || 'Verified',
          submitted: true,
          verifiedAt: docVerification?.verifiedAt || new Date().toISOString()
        });
      }
    }
    
    // Collect workflow data
    const workflow = [];
    const workflowPath = path.join(companyDir(companyName), "workflow.json");
    if (fs.existsSync(workflowPath)) {
      const workflowData = await readJson(workflowPath);
      if (Array.isArray(workflowData)) {
        workflow.push(...workflowData);
      }
    }
    
    // Update client with all data
    const updated = await updateEntity('clients', id, {
      directors: directors,
      shareholders: shareholders,
      documents: documents,
      services: client.services || [],
      payments: client.payments || [],
      workflow: workflow
    });
    
    res.json({ 
      success: true, 
      message: 'Client data synced from company',
      directorsCount: directors.length,
      shareholdersCount: shareholders.length,
      documentsCount: documents.length,
      workflowCount: workflow.length,
      client: updated
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== SERVICE REQUESTS ==========
app.get("/api/service-requests", async (_req, res) => {
  try {
    const items = await listEntities('service-requests');
    res.json(items);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/service-requests", async (req, res) => {
  try {
    const { serviceRequestNumber, serviceType, ...rest } = req.body || {};
    if (!serviceRequestNumber || !serviceRequestNumber.trim()) return res.status(400).json({ error: "serviceRequestNumber required" });
    const item = await createEntity('service-requests', { serviceRequestNumber: serviceRequestNumber.trim(), serviceType, ...rest, status: rest.status || 'pending' });
    await logAudit('create', 'service-request', item.id, rest.createdBy, { serviceRequestNumber });
    res.status(201).json(item);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/service-requests/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await updateEntity('service-requests', id, req.body);
    if (!updated) return res.status(404).json({ error: "Service request not found" });
    await logAudit('update', 'service-request', id, req.body.updatedBy, { changes: Object.keys(req.body) });
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/service-requests/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await getEntity('service-requests', id);
    if (!existing) return res.status(404).json({ error: "Service request not found" });
    await deleteEntity('service-requests', id);
    await logAudit('delete', 'service-request', id, req.query.userId, {});
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== ROLES ==========
app.get("/api/roles", async (_req, res) => {
  try {
    const items = await listEntities('roles');
    res.json(items);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/roles", async (req, res) => {
  try {
    const { name, ...rest } = req.body || {};
    if (!name || !name.trim()) return res.status(400).json({ error: "name required" });
    const role = await createEntity('roles', { name: name.trim(), ...rest });
    await logAudit('create', 'role', role.id, rest.createdBy, { name });
    res.status(201).json(role);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/roles/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await updateEntity('roles', id, req.body);
    if (!updated) return res.status(404).json({ error: "Role not found" });
    await logAudit('update', 'role', id, req.body.updatedBy, { changes: Object.keys(req.body) });
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/roles/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await getEntity('roles', id);
    if (!existing) return res.status(404).json({ error: "Role not found" });
    await deleteEntity('roles', id);
    await logAudit('delete', 'role', id, req.query.userId, {});
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.get("/api/roles/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const role = await getEntity('roles', id);
    if (!role) return res.status(404).json({ error: "Role not found" });
    res.json(role);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== INVOICES ==========
app.get("/api/invoices", async (_req, res) => {
  try {
    const items = await listEntities('invoices');
    res.json(items);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/invoices", async (req, res) => {
  try {
    const { invoiceNumber, ...rest } = req.body || {};
    if (!invoiceNumber || !invoiceNumber.trim()) return res.status(400).json({ error: "invoiceNumber required" });
    const item = await createEntity('invoices', { invoiceNumber: invoiceNumber.trim(), ...rest, status: rest.status || 'draft' });
    await logAudit('create', 'invoice', item.id, rest.createdBy, { invoiceNumber });
    res.status(201).json(item);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/invoices/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await updateEntity('invoices', id, req.body);
    if (!updated) return res.status(404).json({ error: "Invoice not found" });
    await logAudit('update', 'invoice', id, req.body.updatedBy, { changes: Object.keys(req.body) });
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/invoices/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await getEntity('invoices', id);
    if (!existing) return res.status(404).json({ error: "Invoice not found" });
    await deleteEntity('invoices', id);
    await logAudit('delete', 'invoice', id, req.query.userId, {});
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== PAYMENTS ==========
app.get("/api/payments", async (_req, res) => {
  try {
    const items = await listEntities('payments');
    res.json(items);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/payments", async (req, res) => {
  try {
    const { paymentId, invoiceNumber, ...rest } = req.body || {};
    const item = await createEntity('payments', { paymentId: paymentId || uuidv4(), invoiceNumber, ...rest, status: rest.status || 'pending' });
    await logAudit('create', 'payment', item.id, rest.createdBy, { paymentId: item.paymentId });
    res.status(201).json(item);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/payments/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await updateEntity('payments', id, req.body);
    if (!updated) return res.status(404).json({ error: "Payment not found" });
    await logAudit('update', 'payment', id, req.body.updatedBy, { changes: Object.keys(req.body) });
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/payments/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await getEntity('payments', id);
    if (!existing) return res.status(404).json({ error: "Payment not found" });
    await deleteEntity('payments', id);
    await logAudit('delete', 'payment', id, req.query.userId, {});
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== USERS ==========
app.get("/api/users", async (_req, res) => {
  try {
    const items = await listEntities('users');
    res.json(items);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/users", async (req, res) => {
  try {
    const { userName, email, ...rest } = req.body || {};
    if (!userName || !userName.trim()) return res.status(400).json({ error: "userName required" });
    const item = await createEntity('users', { userName: userName.trim(), email, ...rest });
    await logAudit('create', 'user', item.id, rest.createdBy, { userName });
    res.status(201).json(item);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/users/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await updateEntity('users', id, req.body);
    if (!updated) return res.status(404).json({ error: "User not found" });
    await logAudit('update', 'user', id, req.body.updatedBy, { changes: Object.keys(req.body) });
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.delete("/api/users/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const existing = await getEntity('users', id);
    if (!existing) return res.status(404).json({ error: "User not found" });
    await deleteEntity('users', id);
    await logAudit('delete', 'user', id, req.query.userId, {});
    res.json({ ok: true });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== VERIFICATION ==========
app.get("/api/verification", async (_req, res) => {
  try {
    const items = await listEntities('verification');
    res.json(items);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/verification", async (req, res) => {
  try {
    const { documentId, verifier, remarks, ...rest } = req.body || {};
    if (!documentId) return res.status(400).json({ error: "documentId required" });
    const item = await createEntity('verification', { documentId, verifier, remarks, status: 'pending', ...rest });
    await logAudit('create', 'verification', item.id, rest.createdBy, { documentId });
    res.status(201).json(item);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.put("/api/verification/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { status, remarks } = req.body || {};
    if (status && !['verified', 'rejected', 'resubmission'].includes(status)) {
      return res.status(400).json({ error: "status must be verified, rejected, or resubmission" });
    }
    const updated = await updateEntity('verification', id, { status, remarks, verifiedAt: status === 'verified' ? new Date().toISOString() : undefined });
    if (!updated) return res.status(404).json({ error: "Verification record not found" });
    await logAudit('update', 'verification', id, req.body.updatedBy, { status });
    
    // AUTO-CREATE CLIENT when all documents for the company are verified
    if (status === 'verified' && updated.companyName) {
      const companyName = updated.companyName;
      
      // Get all verification records for this company
      const allVerifications = await listEntities('verification');
      const companyVerifications = allVerifications.filter(v => v.companyName === companyName);
      
      // Check if all are verified
      const allVerified = companyVerifications.length > 0 && companyVerifications.every(v => v.status === 'verified');
      
      if (allVerified) {
        // Get company data
        const company = await readJson(path.join(companyDir(companyName), "company.json"));
        
        if (company && company.status !== 'converted_to_client') {
          // Collect directors data
          const directors = [];
          const directorsPath = path.join(companyDir(companyName), "Directors");
          if (fs.existsSync(directorsPath)) {
            const directorFolders = await listDirs(directorsPath);
            for (const dirName of directorFolders) {
              const detailsPath = path.join(directorsPath, dirName, "details.json");
              if (fs.existsSync(detailsPath)) {
                const dirDetails = await readJson(detailsPath);
                // Get all files in director folder
                const dirFiles = await listFiles(path.join(directorsPath, dirName));
                dirDetails.files = dirFiles.filter(f => f !== 'details.json');
                directors.push(dirDetails);
              }
            }
          }
          
          // Collect shareholders data
          const shareholders = [];
          const shareholdersPath = path.join(companyDir(companyName), "Shareholders");
          if (fs.existsSync(shareholdersPath)) {
            const shareholderFolders = await listDirs(shareholdersPath);
            for (const shName of shareholderFolders) {
              const detailsPath = path.join(shareholdersPath, shName, "details.json");
              if (fs.existsSync(detailsPath)) {
                const shDetails = await readJson(detailsPath);
                // Get all files in shareholder folder
                const shFiles = await listFiles(path.join(shareholdersPath, shName));
                shDetails.files = shFiles.filter(f => f !== 'details.json');
                shareholders.push(shDetails);
              }
            }
          }
          
          // Collect KYC documents data
          const documents = [];
          const kycPath = kycDir(companyName);
          if (fs.existsSync(kycPath)) {
            const files = await listFiles(kycPath);
            for (const fileName of files) {
              // Get verification status for this document
              const docVerification = companyVerifications.find(v => 
                v.documentName === fileName || v.documentId === fileName
              );
              documents.push({
                name: fileName,
                documentName: fileName,
                status: docVerification?.status || 'Verified',
                submitted: true,
                verifiedAt: docVerification?.verifiedAt || new Date().toISOString()
              });
            }
          }
          
          // Collect workflow data from company
          const workflow = [];
          const workflowPath = path.join(companyDir(companyName), "workflow.json");
          if (fs.existsSync(workflowPath)) {
            const workflowData = await readJson(workflowPath);
            if (Array.isArray(workflowData)) {
              workflow.push(...workflowData);
            }
          }
          
          // Create client from company with ALL data
          const client = await createEntity('clients', {
            clientName: company.name || companyName,
            clientType: company.companyType || 'Private Limited',
            mobile: company.companyMobile || '',
            email: company.companyEmail || '',
            status: 'Active',
            address: company.registeredAddress || '',
            city: company.city || '',
            state: company.state || '',
            pincode: company.pincode || '',
            convertedFromCompany: companyName,
            verificationCompletedAt: new Date().toISOString(),
            authorizedCapital: company.authorizedCapital || '',
            paidupCapital: company.paidupCapital || '',
            businessActivity: company.businessActivity || '',
            directors: directors,
            shareholders: shareholders,
            documents: documents,
            services: [],
            payments: [],
            workflow: workflow
          });
          
          // Update company status
          await writeJson(path.join(companyDir(companyName), "company.json"), {
            ...company,
            status: 'converted_to_client',
            convertedAt: new Date().toISOString(),
            convertedClientId: client.id
          });
          
          await logAudit('auto-convert', 'company', companyName, 'system', { 
            clientId: client.id, 
            reason: 'All KYC documents verified' 
          });
          
          // Return updated verification with client info
          return res.json({ 
            ...updated, 
            clientCreated: true, 
            clientId: client.id,
            clientName: client.clientName
          });
        }
      }
    }
    
    res.json(updated);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== FORWARD COMPANY → CLIENT ==========
const forwardCompanyToClient = async (companyName, userId) => {
  const company = await readJson(path.join(companyDir(companyName), 'company.json'));
  if (!company) return { ok: false, error: 'Company not found' };
  if (company.status === 'converted_to_client') {
    return { ok: false, error: 'Company is already converted to a client', clientId: company.convertedClientId };
  }

  const directors = [];
  const directorsPath = path.join(companyDir(companyName), 'Directors');
  if (fs.existsSync(directorsPath)) {
    for (const dirName of await listDirs(directorsPath)) {
      const detailsPath = path.join(directorsPath, dirName, 'details.json');
      if (fs.existsSync(detailsPath)) {
        const dirDetails = await readJson(detailsPath);
        const dirFiles = await listFiles(path.join(directorsPath, dirName));
        dirDetails.files = dirFiles.filter((f) => f !== 'details.json');
        directors.push(dirDetails);
      }
    }
  }

  const shareholders = [];
  const shareholdersPath = path.join(companyDir(companyName), 'Shareholders');
  if (fs.existsSync(shareholdersPath)) {
    for (const shName of await listDirs(shareholdersPath)) {
      const detailsPath = path.join(shareholdersPath, shName, 'details.json');
      if (fs.existsSync(detailsPath)) {
        const shDetails = await readJson(detailsPath);
        const shFiles = await listFiles(path.join(shareholdersPath, shName));
        shDetails.files = shFiles.filter((f) => f !== 'details.json');
        shareholders.push(shDetails);
      }
    }
  }

  const allVerifications = await listEntities('verification');
  const companyVerifications = allVerifications.filter((v) => v.companyName === companyName);
  const documents = [];
  const kycPath = kycDir(companyName);
  if (fs.existsSync(kycPath)) {
    for (const fileName of await listFiles(kycPath)) {
      const docVerification = companyVerifications.find(
        (v) => v.documentName === fileName || v.documentId === fileName
      );
      documents.push({
        name: fileName,
        documentName: fileName,
        status: docVerification?.status || 'Verified',
        submitted: true,
        verifiedAt: docVerification?.verifiedAt || new Date().toISOString(),
      });
    }
  }

  // Collect workflow data from company
  const workflow = [];
  const workflowPath = path.join(companyDir(companyName), "workflow.json");
  if (fs.existsSync(workflowPath)) {
    const workflowData = await readJson(workflowPath);
    if (Array.isArray(workflowData)) {
      workflow.push(...workflowData);
    }
  }

  const client = await createEntity('clients', {
    clientName: company.name || companyName,
    clientType: company.companyType || 'Private Limited',
    mobile: company.companyMobile || '',
    email: company.companyEmail || '',
    status: 'Active',
    address: company.registeredAddress || '',
    city: company.city || '',
    state: company.state || '',
    pincode: company.pincode || '',
    convertedFromCompany: companyName,
    verificationCompletedAt: new Date().toISOString(),
    authorizedCapital: company.authorizedCapital || '',
    paidupCapital: company.paidupCapital || '',
    businessActivity: company.businessActivity || '',
    directors,
    shareholders,
    documents,
    services: [],
    payments: [],
    workflow: workflow,
  });

  const restored = { ...company };
  delete restored.revertedFromClientAt;
  delete restored.revertedFromClientId;
  await writeJson(path.join(companyDir(companyName), 'company.json'), {
    ...restored,
    status: 'converted_to_client',
    convertedAt: new Date().toISOString(),
    convertedClientId: client.id,
  });

  await logAudit('forward', 'company', companyName, userId, {
    clientId: client.id,
    reason: 'Manual forward from Company Info',
    fromReverted: !!company.revertedFromClientAt,
  });

  return { ok: true, client, companyName };
};

app.post('/api/companies/:name/forward', async (req, res) => {
  try {
    const { name } = req.params;
    const result = await forwardCompanyToClient(name, req.body?.userId);
    if (!result.ok) return res.status(400).json({ error: result.error, clientId: result.clientId });
    res.json({
      ok: true,
      message: `"${name}" forwarded to client successfully.`,
      clientId: result.client.id,
      clientName: result.client.clientName,
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== UTILITY: Create Missing Verifications ==========
app.post("/api/companies/:name/create-verifications", async (req, res) => {
  try {
    const { name } = req.params;
    const dir = kycDir(name);
    
    // Get all documents for this company
    const documents = [];
    for (const f of await listFiles(dir)) {
      if (f.endsWith('.json')) {
        const doc = await readJson(path.join(dir, f));
        if (doc) documents.push(doc);
      }
    }
    
    // Get existing verifications
    const allVerifications = await listEntities('verification');
    const companyVerifications = allVerifications.filter(v => v.companyName === name);
    
    // Create verification for documents that don't have one
    let created = 0;
    for (const doc of documents) {
      const hasVerification = companyVerifications.some(v => v.documentId === doc.id);
      if (!hasVerification) {
        await createEntity('verification', {
          documentId: doc.id,
          companyName: name,
          docType: doc.docType || 'Unknown Document',
          status: 'pending',
          verifier: '',
          remarks: 'Created via utility endpoint',
        });
        await logAudit('utility-create', 'verification', doc.id, 'system', { docType: doc.docType, company: name });
        created++;
      }
    }
    
    res.json({ 
      success: true, 
      message: `Created ${created} verification record(s)`,
      totalDocuments: documents.length,
      created: created
    });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== FORMS ==========
const FORM_TEMPLATES = [
  {
    id: 'dir-2',
    name: 'Form DIR-2',
    type: 'director',
    description: 'Consent to act as a Director of a Company',
    fields: [
      'din', 'directorName', 'fatherName', 'address', 'email', 'mobile',
      'pan', 'occupation', 'dob', 'nationality', 'otherDirectorships',
      'membershipNo', 'certificateNo'
    ]
  },
  {
    id: 'noc',
    name: 'NOC for Registered Office',
    type: 'director',
    description: 'No Objection Certificate for using registered office address',
    fields: ['ownerName', 'companyName', 'address']
  }
];

const FORM_BASE_CSS = `
  * { box-sizing: border-box; }
  body { font-family: 'Calibri', 'Calibri Regular', sans-serif; max-width: 820px; margin: 32px auto; padding: 24px 40px; color: #111; line-height: 1.5; }
  h1 { text-align: center; font-size: 22px; letter-spacing: 1px; margin: 0 0 8px; font-weight: 700; }
  h2 { font-size: 15px; margin: 24px 0 10px; border-bottom: 1px solid #000; padding-bottom: 4px; }
  .subtitle { text-align: center; font-size: 13px; color: #555; margin-bottom: 20px; font-style: italic; }
  .doc-meta { display: flex; justify-content: space-between; font-size: 12px; color: #555; border-bottom: 1px solid #ccc; padding-bottom: 8px; margin-bottom: 20px; }
  table { width: 100%; border-collapse: collapse; margin: 12px 0 18px; }
  th, td { border: 1px solid #333; padding: 8px 10px; text-align: left; font-size: 13px; vertical-align: top; }
  th { background: #f3f4f6; font-weight: 700; width: 30%; }
  .clause { margin: 14px 0 10px; font-size: 14px; }
  .clause-num { font-weight: 700; }
  .sig-block { margin-top: 60px; display: flex; justify-content: space-between; }
  .sig-block > div { text-align: center; font-size: 13px; }
  .sig-line { border-top: 1px solid #000; width: 200px; margin: 0 auto 6px; padding-top: 4px; }
  .footer-note { margin-top: 40px; font-size: 11px; color: #666; text-align: center; border-top: 1px dashed #ccc; padding-top: 10px; }
  .empty { color: #999; font-style: italic; }
`;

const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

const renderFormHtml = (template, ctx) => {
  const { client, company, data } = ctx;
  const cn = company?.name || company?.proposedName1 || company?.companyName || data?.companyName || '';
  const ro = company?.address || company?.registeredOffice || data?.registeredOffice || '';
  const cap = company?.authorizedCapital || data?.capitalClause || '';
  const shareCap = company?.paidUpCapital || data?.shareCapital || '';
  const cin = company?.cin || data?.cin || '';
  const today = new Date().toISOString().slice(0, 10);
  const clientName = client?.clientName || data?.applicantName || '';
  const clientEmail = client?.email || data?.email || '';
  const clientMobile = client?.mobile || data?.mobile || '';
  const obj = data?.mainObjects || `To carry on the business of ${cn || 'the company'} and to do all such things as are incidental or conducive to the attainment of the above object.`;

  switch (template.id) {
    case 'moa':
      return `<!doctype html><html><head><meta charset="utf-8"><title>MOA - ${escapeHtml(cn)}</title><style>${FORM_BASE_CSS}</style></head><body>
        <h1>MEMORANDUM OF ASSOCIATION</h1>
        <div class="subtitle">Of ${escapeHtml(cn || '[Company Name]')} (A Private Limited Company)</div>
        <div class="doc-meta"><span>Company: <strong>${escapeHtml(cn || '—')}</strong></span><span>Date: ${today}</span></div>
        <p>The subscribers whose names and addresses are subscribed hereto are desirous of being formed into a Company in pursuance of this Memorandum of Association, and they respectively agree to take the number of shares in the capital of the Company set opposite their respective names.</p>
        <h2>TABLE A — Clauses</h2>
        <div class="clause"><span class="clause-num">I.</span> The name of the Company is <strong>${escapeHtml(cn || '_______________')}</strong>.</div>
        <div class="clause"><span class="clause-num">II.</span> The Registered Office of the Company will be situated in the State of <strong>${escapeHtml(ro || '_______________')}</strong>.</div>
        <div class="clause"><span class="clause-num">III.</span> The objects for which the Company is established are: <em>${escapeHtml(obj)}</em></div>
        <div class="clause"><span class="clause-num">IV.</span> The liability of the Members is limited.</div>
        <div class="clause"><span class="clause-num">V.</span> The Authorised Share Capital of the Company is <strong>${escapeHtml(cap || 'Rs. _______________')}</strong> divided into equity shares of the requisite denominations.</div>
        <h2>Subscriber Details</h2>
        <table>
          <tr><th>Subscriber</th><td>${escapeHtml(clientName || '_______________________')}</td></tr>
          <tr><th>Address</th><td>${escapeHtml(clientEmail || '_______________________')}</td></tr>
          <tr><th>Shares Subscribed</th><td>${escapeHtml(shareCap || '_______')}</td></tr>
        </table>
        <div class="sig-block"><div><div class="sig-line">Signature</div>${escapeHtml(clientName || 'Subscriber')}</div><div><div class="sig-line">Witness</div>Name & Address</div></div>
        <div class="footer-note">Generated on ${today} via FormaFlow</div>
      </body></html>`;

    case 'aoa':
      return `<!doctype html><html><head><meta charset="utf-8"><title>AOA - ${escapeHtml(cn)}</title><style>${FORM_BASE_CSS}</style></head><body>
        <h1>ARTICLES OF ASSOCIATION</h1>
        <div class="subtitle">Of ${escapeHtml(cn || '[Company Name]')}</div>
        <div class="doc-meta"><span>Company: <strong>${escapeHtml(cn || '—')}</strong></span><span>Date: ${today}</span></div>
        <h2>Table A — Articles of Association</h2>
        <div class="clause"><span class="clause-num">1.</span> The Regulations contained in Table A in the First Schedule to the Companies Act, 2013 shall apply to the Company, in so far as they are not inconsistent with these Articles.</div>
        <div class="clause"><span class="clause-num">2.</span> The Company shall maintain a Register of Members and Register of Directors at its Registered Office.</div>
        <div class="clause"><span class="clause-num">3.</span> The Share Capital of the Company is <strong>${escapeHtml(shareCap || 'Rs. _______________')}</strong> divided into equity shares of the requisite denominations.</div>
        <div class="clause"><span class="clause-num">4.</span> A Director may be appointed by the subscribers to the Memorandum, or by resolution of the Company in General Meeting.</div>
        <div class="clause"><span class="clause-num">5.</span> A meeting of the Members may be called by giving not less than 7 days' notice in writing.</div>
        <div class="clause"><span class="clause-num">6.</span> Every Member holding equity shares shall have voting rights in proportion to his share of the paid-up equity capital.</div>
        <table>
          <tr><th>Company Name</th><td>${escapeHtml(cn || '—')}</td></tr>
          <tr><th>Registered Office</th><td>${escapeHtml(ro || '—')}</td></tr>
          <tr><th>Share Capital</th><td>${escapeHtml(shareCap || '—')}</td></tr>
        </table>
        <div class="sig-block"><div><div class="sig-line">Director</div>${escapeHtml(clientName || '________________')}</div><div><div class="sig-line">Director</div>________________</div></div>
        <div class="footer-note">Generated on ${today} via FormaFlow</div>
      </body></html>`;

    case 'inc-22':
      return `<!doctype html><html><head><meta charset="utf-8"><title>INC-22 - ${escapeHtml(cn)}</title><style>${FORM_BASE_CSS}</style></head><body>
        <h1>FORM INC-22</h1>
        <div class="subtitle">Notice of situation or change of situation of registered office</div>
        <div class="doc-meta"><span>Company: <strong>${escapeHtml(cn || '—')}</strong></span><span>Date: ${today}</span></div>
        <h2>Particulars of the Company</h2>
        <table>
          <tr><th>Corporate Identity Number (CIN)</th><td>${escapeHtml(cin || '<span class="empty">To be allotted</span>')}</td></tr>
          <tr><th>Name of the Company</th><td>${escapeHtml(cn || '—')}</td></tr>
          <tr><th>Address of the Registered Office</th><td>${escapeHtml(ro || '—')}</td></tr>
          <tr><th>Date of Incorporation</th><td>${escapeHtml(company?.incorporationDate || '—')}</td></tr>
          <tr><th>Effective Date of Change</th><td>${escapeHtml(data?.effectiveDate || today)}</td></tr>
        </table>
        <h2>Declaration</h2>
        <p>I, <strong>${escapeHtml(clientName || '_______________________')}</strong>, hereby declare that the particulars given above are true and correct to the best of my knowledge and belief.</p>
        <div class="sig-block"><div><div class="sig-line">Director / Authorised Signatory</div>${escapeHtml(clientName || '—')}</div><div><div class="sig-line">DSC Affixed</div>${escapeHtml(clientEmail || clientMobile || '—')}</div></div>
        <div class="footer-note">Generated on ${today} via FormaFlow</div>
      </body></html>`;

    case 'dir-2': {
      const dir = data?.director || {};
      const din = dir.din || data?.din || '';
      const dirName = dir.directorName || dir.name || data?.directorName || '';
      const fatherName = dir.fatherName || data?.fatherName || '';
      const address = (dir.residentialAddress || dir.address || data?.address || '').replace(/\n/g, ', ');
      const email = dir.email || data?.email || clientEmail || '';
      const mobile = dir.mobile || data?.mobile || clientMobile || '';
      const pan = dir.pan || data?.pan || '';
      const occupation = dir.occupation || data?.occupation || '';
      const dob = dir.dob || data?.dob || '';
      const nationality = (dir.nationality || data?.nationality || '').replace(/^./, (c) => c.toUpperCase());
      const otherDirs = data?.otherDirectorships || '';
      const membershipNo = data?.membershipNo || 'NIL';
      const certNo = data?.certificateNo || 'NIL';
      const formattedDob = dob ? new Date(dob).toLocaleDateString('en-GB').replace(/\//g, '/') : '_______________________';
      const dir2Style = `
        @page { size: letter; margin: 0.5in; }
        body { font-family: 'Calibri', 'Calibri Regular', sans-serif; width: 7.5in; margin: 0 auto; padding: 0; color: #111; line-height: 1.4; font-size: 11pt; }
        h1 { text-align: center; font-weight: 700; margin: 0 0 6px; }
        h1.title { font-size: 12pt; }
        h1.declaration { font-size: 12pt; }
        .subtitle { text-align: center; font-size: 10pt; color: #555; margin-bottom: 16px; font-style: italic; }
        table { width: 100%; border-collapse: collapse; margin: 8px 0 14px; }
        th, td { border: 1px solid #333; padding: 6px 8px; text-align: left; font-size: 11pt; vertical-align: top; }
        th { background: #f3f4f6; font-weight: 700; }
        .sig-block { margin-top: 40px; display: flex; justify-content: flex-end; }
        .sig-block > div { text-align: center; font-size: 11pt; }
        .sig-line { border-top: 1px solid #000; width: 200px; margin: 0 0 6px auto; padding-top: 4px; }
        ol { margin: 8px 0 0 0; padding-left: 0; list-style: none; }
        li { font-size: 11pt; margin: 4px 0; line-height: 1.5; }
        .page-border { border: thin solid #000; padding: 52px; min-height: 9in; }
      `;
      return `<!doctype html><html><head><meta charset="utf-8"><title>DIR-2 - ${escapeHtml(dirName)}</title><style>${dir2Style}</style></head><body>
        <div class="page-border">
          <h1 class="title"><u>Form DIR-2</u></h1>
          <div class="subtitle">Consent to act as a director of a company</div>
          <div style="text-align:center;font-size:10pt;margin:0 0 12px;color:#555">[Pursuant to section 152(5) and rule 8 of Companies (Appointment and Qualification of Directors) Rules, 2014]</div>
          <p style="margin:12px 0 4px;">To</p>
          <p style="margin:0 0 10px;"><strong>${escapeHtml(cn || '_______________________')}</strong><br/>(Under Incorporation)</p>
          <p style="margin:12px 0 12px;">Subject: <strong>Consent to act as a director.</strong></p>
          <p>I <strong>${escapeHtml(dirName || '_______________________')}</strong> give my consent to act as a director of <strong>${escapeHtml(cn || '_______________________')}</strong>, pursuant to sub-section (5) of section 152 of the Companies Act, 2013 and certify that I am not disqualified to become a director under the Companies Act, 2013.</p>
          <ol style="counter-reset:item;">
            <li style="counter-increment:item;"><span style="display:inline-block;width:24px;">1.</span>Director Identification Number (DIN): <strong>${escapeHtml(din || '_______________________')}</strong></li>
            <li style="counter-increment:item;"><span style="display:inline-block;width:24px;">2.</span>Name (in full): <strong>${escapeHtml(dirName || '_______________________')}</strong></li>
            <li style="counter-increment:item;"><span style="display:inline-block;width:24px;">3.</span>Father's Name (in full): <strong>${escapeHtml(fatherName || '_______________________')}</strong></li>
            <li style="counter-increment:item;"><span style="display:inline-block;width:24px;">4.</span>Address: <strong>${escapeHtml(address || '_______________________')}</strong></li>
            <li style="counter-increment:item;"><span style="display:inline-block;width:24px;">5.</span>E-mail id: <strong>${escapeHtml(email || '_______________________')}</strong></li>
            <li style="counter-increment:item;"><span style="display:inline-block;width:24px;">6.</span>Mobile no.: <strong>${escapeHtml(mobile || '_______________________')}</strong></li>
            <li style="counter-increment:item;"><span style="display:inline-block;width:24px;">7.</span>Income-tax Pan: <strong>${escapeHtml(pan || '_______________________')}</strong></li>
            <li style="counter-increment:item;"><span style="display:inline-block;width:24px;">8.</span>Occupation: <strong>${escapeHtml(occupation || '_______________________')}</strong></li>
            <li style="counter-increment:item;"><span style="display:inline-block;width:24px;">9.</span>Date of birth: <strong>${escapeHtml(formattedDob)}</strong></li>
            <li style="counter-increment:item;"><span style="display:inline-block;width:24px;">10.</span>Nationality: <strong>${escapeHtml(nationality || '_______________________')}</strong></li>
            <li style="counter-increment:item;margin-top:6px;"><span style="display:inline-block;width:24px;vertical-align:top;">11.</span><span>No. of companies in which I am already a Director and out of such companies the names of the companies in which I am a Managing Director, Chief Executive Officer, Whole time Director, Secretary, Chief Financial Officer, and Manager.<br/><br/><strong>${escapeHtml(otherDirs || 'NIL')}</strong></span></li>
            <li style="counter-increment:item;"><span style="display:inline-block;width:24px;">12.</span>Particulars of membership No. and Certificate of practice No. if the applicant is a member of any professional institute. <strong>${escapeHtml(membershipNo)}</strong> <span style="color:#666">(specify)</span> state <strong>${escapeHtml(certNo)}</strong> if none: <strong>NIL</strong></li>
          </ol>
        </div>
        <div style="page-break-before: always; mso-page-break-before: always;"></div>
        <div class="page-border">
          <h1 class="declaration"><u>DECLARATION</u></h1>
          <ol style="counter-reset:ditem;margin-top:20px;">
            <li style="counter-increment:ditem;margin:14px 0;font-size:11pt;line-height:1.5;"><span style="display:inline-block;width:24px;vertical-align:top;">i.</span><span>I declare that I have not been convicted of any offence in connection with the promotion, formation or management of any company or LLP and have not been found guilty of any fraud or misfeasance or of any breach of duty to any company under this Act or any previous company law in the last five years. I further declare that if appointed my total Directorship in all the companies shall not exceed the prescribed number of companies in which a person can be appointed as a Director.</span></li>
            <li style="counter-increment:ditem;margin:14px 0;font-size:11pt;line-height:1.5;"><span style="display:inline-block;width:24px;vertical-align:top;">ii.</span><span>I further declare that – I am not required to obtain the security clearance from the Ministry of Home Affairs, Government of India before seeking appointment as director.</span></li>
          </ol>
          <div class="sig-block" style="margin-top:50px;">
            <div style="text-align:right;">
              <div style="margin-bottom:4px;">Signature:</div>
              <div style="font-weight:700;margin-top:6px;">${escapeHtml(dirName || '_______________________')}</div>
              <div style="margin-top:4px;">Designation: Director</div>
            </div>
          </div>
          <div style="margin-top:30px;">
            <div>Date: ${escapeHtml(data?.signDate || new Date().toLocaleDateString('en-GB'))}</div>
            <div>Place: ${escapeHtml(data?.signPlace || '_______________________')}</div>
          </div>
          <h2 style="font-size:11pt;margin-top:30px;">Attachments:</h2>
          <ol style="list-style:none;padding-left:0;counter-reset:aitem;">
            <li style="counter-increment:aitem;margin:4px 0;">1. Proof of identity;</li>
            <li style="counter-increment:aitem;margin:4px 0;">2. Proof of residence</li>
          </ol>
        </div>
      </body></html>`;
    }

    case 'dir-3':
      return `<!doctype html><html><head><meta charset="utf-8"><title>DIR-3 - ${escapeHtml(clientName)}</title><style>${FORM_BASE_CSS}</style></head><body>
        <h1>FORM DIR-3</h1>
        <div class="subtitle">Application for allotment of Director Identification Number (DIN)</div>
        <div class="doc-meta"><span>Applicant: <strong>${escapeHtml(clientName || '—')}</strong></span><span>Date: ${today}</span></div>
        <h2>Particulars of the Applicant</h2>
        <table>
          <tr><th>Full Name</th><td>${escapeHtml(data?.applicantName || clientName || '—')}</td></tr>
          <tr><th>Father's Name</th><td>${escapeHtml(data?.fatherName || '—')}</td></tr>
          <tr><th>Date of Birth</th><td>${escapeHtml(data?.dob || '—')}</td></tr>
          <tr><th>PAN</th><td>${escapeHtml(data?.pan || '—')}</td></tr>
          <tr><th>Aadhaar</th><td>${escapeHtml(data?.aadhaar || '—')}</td></tr>
          <tr><th>Mobile</th><td>${escapeHtml(data?.mobile || clientMobile || '—')}</td></tr>
          <tr><th>Email</th><td>${escapeHtml(data?.email || clientEmail || '—')}</td></tr>
        </table>
        <h2>Verification</h2>
        <p>I, <strong>${escapeHtml(data?.applicantName || clientName || '_______________________')}</strong>, hereby verify that the particulars given above are true, correct and complete to the best of my knowledge and belief.</p>
        <div class="sig-block"><div><div class="sig-line">Signature of Applicant</div>${escapeHtml(data?.applicantName || clientName || '—')}</div><div><div class="sig-line">Place & Date</div>${today}</div></div>
        <div class="footer-note">Generated on ${today} via FormaFlow</div>
      </body></html>`;

    case 'mgt-7':
      return `<!doctype html><html><head><meta charset="utf-8"><title>MGT-7 - ${escapeHtml(cn)}</title><style>${FORM_BASE_CSS}</style></head><body>
        <h1>FORM MGT-7</h1>
        <div class="subtitle">Annual Return (other than OPC and Small Company)</div>
        <div class="doc-meta"><span>Company: <strong>${escapeHtml(cn || '—')}</strong></span><span>Financial Year: ${escapeHtml(data?.financialYear || new Date().getFullYear() - 1 + '-' + new Date().getFullYear().toString().slice(-2))}</span></div>
        <h2>Particulars of the Company</h2>
        <table>
          <tr><th>CIN</th><td>${escapeHtml(cin || '—')}</td></tr>
          <tr><th>Name of the Company</th><td>${escapeHtml(cn || '—')}</td></tr>
          <tr><th>Registered Office</th><td>${escapeHtml(ro || '—')}</td></tr>
          <tr><th>Total Members</th><td>${escapeHtml(data?.totalMembers || '—')}</td></tr>
          <tr><th>Total Secured Debt</th><td>${escapeHtml(data?.totalDebt || 'Nil')}</td></tr>
        </table>
        <h2>Particulars of Shareholders</h2>
        <table>
          <tr><th>S.No</th><th>Name of Shareholder</th><th>Shares Held</th></tr>
          <tr><td>1</td><td>${escapeHtml(clientName || '_______________________')}</td><td>________</td></tr>
        </table>
        <div class="sig-block"><div><div class="sig-line">Director</div>${escapeHtml(clientName || '—')}</div><div><div class="sig-line">Company Secretary</div>________________</div></div>
        <div class="footer-note">Generated on ${today} via FormaFlow</div>
      </body></html>`;

    case 'itr':
      return `<!doctype html><html><head><meta charset="utf-8"><title>ITR - ${escapeHtml(clientName)}</title><style>${FORM_BASE_CSS}</style></head><body>
        <h1>INCOME TAX RETURN</h1>
        <div class="subtitle">For Business / Professional Income</div>
        <div class="doc-meta"><span>Assessee: <strong>${escapeHtml(clientName || '—')}</strong></span><span>A.Y.: ${escapeHtml(data?.assessmentYear || '2025-26')}</span></div>
        <h2>Personal Information</h2>
        <table>
          <tr><th>PAN</th><td>${escapeHtml(data?.pan || '—')}</td></tr>
          <tr><th>Name</th><td>${escapeHtml(clientName || '—')}</td></tr>
          <tr><th>Business Name</th><td>${escapeHtml(data?.businessName || cn || '—')}</td></tr>
          <tr><th>AOP / Firm</th><td>${escapeHtml(data?.aop || '—')}</td></tr>
          <tr><th>Mobile / Email</th><td>${escapeHtml(clientMobile || '')} / ${escapeHtml(clientEmail || '')}</td></tr>
        </table>
        <h2>Computation of Total Income</h2>
        <table>
          <tr><th>Total Income from Business</th><td>Rs. ${escapeHtml(data?.totalIncome || '________')}</td></tr>
          <tr><th>Tax Paid (TDS / Advance)</th><td>Rs. ${escapeHtml(data?.taxPaid || '________')}</td></tr>
          <tr><th>Refund Due / (Tax Payable)</th><td>Rs. _______________</td></tr>
        </table>
        <div class="sig-block"><div><div class="sig-line">Signature of Assessee</div>${escapeHtml(clientName || '—')}</div><div><div class="sig-line">Date</div>${today}</div></div>
        <div class="footer-note">Generated on ${today} via FormaFlow</div>
      </body></html>`;

    case 'noc': {
      const ownerName = data?.ownerName || data?.director?.directorName || data?.director?.name || '';
      const formattedDate = new Date().toLocaleDateString('en-GB');
      return `<!doctype html><html><head><meta charset="utf-8"><title>NOC - ${escapeHtml(cn)}</title><style>${FORM_BASE_CSS}</style></head><body>
        <div style="text-align:right;margin-bottom:4px;"><strong>Date: ${escapeHtml(data?.nocDate || formattedDate)}</strong></div>
        <p style="margin:30px 0 6px;">To,</p>
        <p style="margin:0 0 6px;">The Registrar of Companies,</p>
        <p style="margin:0 0 24px;">Pune</p>
        <p style="margin:14px 0 14px;"><strong>Sub: NOC for using registered office address</strong></p>
        <p style="margin:20px 0 0;">Respected Sir,</p>
        <p style="margin:12px 0 0;text-align:justify;">
          I, <strong>${escapeHtml(ownerName || '_______________________')}</strong>,
          hereby give no objection certificate to <strong>${escapeHtml(cn || '_______________________')}</strong>
          for using address as <strong>${escapeHtml(ro || '_______________________')}</strong>
          for registered office address for the same.
        </p>
        <p style="margin:30px 0 0;">Thanking You.</p>
        <p style="margin:4px 0 0;">Yours faithfully,</p>
        <div class="sig-block" style="margin-top:50px;">
          <div style="text-align:left;flex:1;">
            <div class="sig-line" style="margin:0 0 6px 0;"></div>
            <div style="font-weight:700;margin-top:6px;">${escapeHtml(ownerName || '_______________________')}</div>
            <div style="margin-top:4px;">(Owner)</div>
          </div>
        </div>
      </body></html>`;
    }

    case 'gst-reg':
      return `<!doctype html><html><head><meta charset="utf-8"><title>GST REG - ${escapeHtml(cn || clientName)}</title><style>${FORM_BASE_CSS}</style></head><body>
        <h1>APPLICATION FOR GST REGISTRATION</h1>
        <div class="subtitle">Application under Section 25 of the CGST Act, 2017</div>
        <div class="doc-meta"><span>Applicant: <strong>${escapeHtml(clientName || '—')}</strong></span><span>Date: ${today}</span></div>
        <h2>Particulars of the Business</h2>
        <table>
          <tr><th>Legal Name of the Business</th><td>${escapeHtml(data?.businessName || cn || '—')}</td></tr>
          <tr><th>PAN of the Business</th><td>${escapeHtml(data?.pan || '—')}</td></tr>
          <tr><th>Principal Place of Business</th><td>${escapeHtml(data?.address || ro || '—')}</td></tr>
          <tr><th>Type of Business</th><td>${escapeHtml(data?.businessType || '—')}</td></tr>
        </table>
        <h2>Bank Account Details</h2>
        <table>
          <tr><th>Bank Account Number</th><td>${escapeHtml(data?.bankDetails?.accountNumber || '—')}</td></tr>
          <tr><th>IFSC</th><td>${escapeHtml(data?.bankDetails?.ifsc || '—')}</td></tr>
          <tr><th>Bank & Branch</th><td>${escapeHtml(data?.bankDetails?.bankName || '—')}</td></tr>
        </table>
        <h2>Authorised Signatory</h2>
        <p>Name: <strong>${escapeHtml(clientName || '—')}</strong> &nbsp; | &nbsp; Email: <strong>${escapeHtml(clientEmail || '—')}</strong></p>
        <div class="sig-block"><div><div class="sig-line">Authorised Signatory</div>${escapeHtml(clientName || '—')}</div><div><div class="sig-line">Place & Date</div>${today}</div></div>
        <div class="footer-note">Generated on ${today} via FormaFlow</div>
      </body></html>`;

    default:
      return `<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(template.name)}</title><style>${FORM_BASE_CSS}</style></head><body>
        <h1>${escapeHtml(template.name)}</h1>
        <div class="doc-meta"><span>Date: ${today}</span></div>
        <p>Form generated for client <strong>${escapeHtml(clientName || '—')}</strong>${cn ? ' and company <strong>' + escapeHtml(cn) + '</strong>' : ''}.</p>
        <pre style="white-space:pre-wrap;font-size:12px;background:#f9fafb;padding:12px;border:1px solid #e5e7eb;">${escapeHtml(JSON.stringify(data, null, 2))}</pre>
      </body></html>`;
  }
};

app.get("/api/forms", (_req, res) => {
  res.json(FORM_TEMPLATES);
});

app.post("/api/forms/generate", async (req, res) => {
  try {
    const { formType, clientId, companyId, directorId, data } = req.body || {};
    if (!formType) return res.status(400).json({ error: "formType required" });
    const template = FORM_TEMPLATES.find(t => t.id === formType);
    if (!template) return res.status(404).json({ error: "Form template not found" });

    let client = null;
    if (clientId) client = await getEntity('clients', clientId);

    let company = null;
    if (companyId) {
      company = await readJson(path.join(companyDir(companyId), 'company.json'));
      if (company) company.name = companyId;
    }

    let director = null;
    if (directorId && companyId) {
      const dir = await readJson(path.join(personDir(companyId, 'Directors', directorId), 'details.json'));
      if (dir) director = { ...dir, name: dir.directorName || dir.name, id: directorId };
    }

    const mergedData = { ...(data || {}), director };
    const html = renderFormHtml(template, { client, company, data: mergedData });

    const form = await createEntity('forms', {
      formType,
      templateName: template.name,
      clientId: clientId || null,
      companyId: companyId || null,
      directorId: directorId || null,
      data: data || {},
      status: 'generated',
      generatedAt: new Date().toISOString()
    });
    await logAudit('generate', 'form', form.id, req.body.createdBy, { formType, clientId, companyId, directorId });
    res.status(201).json({ ...form, html });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== REPORTS ==========
app.get("/api/reports/:type", async (req, res) => {
  try {
    const { type } = req.params;
    let result;
    switch (type) {
      case 'leads': {
        const leads = await listEntities('leads');
        const total = leads.length;
        const byStatus = {};
        const bySource = {};
        for (const l of leads) {
          byStatus[l.status || 'unknown'] = (byStatus[l.status || 'unknown'] || 0) + 1;
          bySource[l.source || 'unknown'] = (bySource[l.source || 'unknown'] || 0) + 1;
        }
        result = { total, byStatus, bySource, leads };
        break;
      }
      case 'clients': {
        const clients = await listEntities('clients');
        const total = clients.length;
        const active = clients.filter(c => c.status !== 'archived').length;
        const archived = clients.filter(c => c.status === 'archived').length;
        const byType = {};
        for (const c of clients) {
          byType[c.clientType || 'unknown'] = (byType[c.clientType || 'unknown'] || 0) + 1;
        }
        result = { total, active, archived, byType, clients };
        break;
      }
      case 'services': {
        const services = await listEntities('service-requests');
        const total = services.length;
        const byStatus = {};
        const byType = {};
        for (const s of services) {
          byStatus[s.status || 'unknown'] = (byStatus[s.status || 'unknown'] || 0) + 1;
          byType[s.serviceType || 'unknown'] = (byType[s.serviceType || 'unknown'] || 0) + 1;
        }
        result = { total, byStatus, byType, services };
        break;
      }
      case 'kyc': {
        const companies = await listDirs(DATA_DIR);
        const allDocs = [];
        let total = 0, verified = 0, pending = 0, rejected = 0;
        for (const c of companies) {
          if (SYS_DIRS.includes(c)) continue;
          const dir = kycDir(c);
          for (const f of await listFiles(dir)) {
            if (!f.endsWith('.json')) continue;
            const doc = await readJson(path.join(dir, f));
            if (doc) {
              allDocs.push({ ...doc, company: c });
              total++;
              if (doc.status === 'verified') verified++;
              else if (doc.status === 'rejected') rejected++;
              else pending++;
            }
          }
        }
        result = { total, verified, pending, rejected, documents: allDocs };
        break;
      }
      case 'verification': {
        const verifications = await listEntities('verification');
        const total = verifications.length;
        const byStatus = {};
        for (const v of verifications) {
          byStatus[v.status || 'pending'] = (byStatus[v.status || 'pending'] || 0) + 1;
        }
        result = { total, byStatus, verifications };
        break;
      }
      case 'payments': {
        const payments = await listEntities('payments');
        const total = payments.length;
        const totalPaid = payments.reduce((s, p) => s + (Number(p.amountPaid) || 0), 0);
        const totalBalance = payments.reduce((s, p) => s + (Number(p.balanceAmount) || 0), 0);
        const byMethod = {};
        const byStatus = {};
        for (const p of payments) {
          byMethod[p.paymentMethod || 'unknown'] = (byMethod[p.paymentMethod || 'unknown'] || 0) + 1;
          byStatus[p.status || 'unknown'] = (byStatus[p.status || 'unknown'] || 0) + 1;
        }
        result = { total, totalPaid, totalBalance, byMethod, byStatus, payments };
        break;
      }
      case 'team': {
        const users = await listEntities('users');
        const total = users.length;
        const byRole = {};
        const byDepartment = {};
        for (const u of users) {
          byRole[u.role || 'unknown'] = (byRole[u.role || 'unknown'] || 0) + 1;
          byDepartment[u.department || 'unknown'] = (byDepartment[u.department || 'unknown'] || 0) + 1;
        }
        result = { total, byRole, byDepartment, users };
        break;
      }
      case 'workflow': {
        const workflowItems = [];
        const companies = await listDirs(DATA_DIR);
        for (const c of companies) {
          if (['leads','clients','service-requests','invoices','payments','users','verification','forms','audit'].includes(c)) continue;
          const wfDir = path.join(companyDir(c), 'Workflow');
          for (const f of await listFiles(wfDir)) {
            if (!f.endsWith('.json')) continue;
            const stage = await readJson(path.join(wfDir, f));
            if (stage) workflowItems.push(stage);
          }
        }
        const total = workflowItems.length;
        const byStage = {};
        for (const s of workflowItems) {
          byStage[s.stageName || 'unknown'] = (byStage[s.stageName || 'unknown'] || 0) + 1;
        }
        result = { total, byStage, workflowItems };
        break;
      }
      default:
        return res.status(400).json({ error: `Unknown report type: ${type}` });
    }
    res.json(result);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== SEARCH ==========
app.get("/api/search", async (req, res) => {
  try {
    const q = String(req.query.q || "").toLowerCase().trim();
    if (!q) return res.json([]);
    const results = [];

  // Search companies
  for (const company of await listDirs(DATA_DIR)) {
    if (SYS_DIRS.includes(company)) continue;
    if (company.toLowerCase().includes(q)) {
      results.push({ kind: "company", company });
    }
    // Search directors
    for (const type of ["Directors", "Shareholders"]) {
      for (const person of await listDirs(path.join(companyDir(company), type))) {
        if (person.toLowerCase().includes(q)) {
          results.push({ kind: "person", type: type.toLowerCase(), company, person });
        } else {
          const dp = path.join(companyDir(company), type, person, "details.json");
          const details = await readJson(dp);
          if (details) {
            for (const field of ['directorName', 'name', 'email', 'mobile', 'pan', 'aadhaar']) {
              if (String(details[field] || '').toLowerCase().includes(q)) {
                results.push({ kind: "person", type: type.toLowerCase(), company, person, matchedField: field });
                break;
              }
            }
          }
        }
      }
    }
    // Search document files
    for (const file of await listFiles(docsDir(company))) {
      if (file.toLowerCase().includes(q)) {
        results.push({ kind: "document", company, file });
      }
    }
  }

  // Search leads
  for (const lead of await listEntities('leads')) {
    for (const field of ['leadName', 'mobile', 'email', 'source']) {
      if (String(lead[field] || '').toLowerCase().includes(q)) {
        results.push({ kind: "lead", id: lead.id, leadName: lead.leadName, matchedField: field });
        break;
      }
    }
  }

  // Search clients
  for (const client of await listEntities('clients')) {
    for (const field of ['clientName', 'mobile', 'email', 'clientType']) {
      if (String(client[field] || '').toLowerCase().includes(q)) {
        results.push({ kind: "client", id: client.id, clientName: client.clientName, matchedField: field });
        break;
      }
    }
  }

  res.json(results.slice(0, 100));
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== DASHBOARD ==========
app.get("/api/dashboard", async (_req, res) => {
  try {
    const leads = await listEntities('leads');
    const clients = await listEntities('clients');
    const services = await listEntities('service-requests');
    const payments = await listEntities('payments');

    let pendingKYC = 0;
    let expiringDocuments = 0;
    for (const company of await listDirs(DATA_DIR)) {
      if (SYS_DIRS.includes(company)) continue;
      for (const f of await listFiles(kycDir(company))) {
        if (!f.endsWith('.json')) continue;
        const doc = await readJson(path.join(kycDir(company), f));
        if (doc) {
          if (doc.status?.toLowerCase() !== 'verified') pendingKYC++;
          if (doc.expiryDate) {
            const ms = new Date(doc.expiryDate) - Date.now();
            if (ms > 0 && ms < 30 * 24 * 60 * 60 * 1000) expiringDocuments++;
          }
        }
      }
    }
    const verifications = await listEntities('verification');
    const pendingVerif = verifications.filter(v => v.status?.toLowerCase() === 'pending' || !v.status).length;

    const totalLeads = leads.length;
    const activeClients = clients.filter(c => c.status?.toLowerCase() === 'active').length;
    const pendingPayments = payments.filter(p => p.status?.toLowerCase() === 'pending' || p.status?.toLowerCase() === 'due').length;
    const activeCases = services.filter(s => s.status?.toLowerCase() === 'active' || s.status?.toLowerCase() === 'in-progress' || s.status?.toLowerCase() === 'pending').length;
    const completedCases = services.filter(s => s.status?.toLowerCase() === 'completed' || s.status?.toLowerCase() === 'done').length;

    res.json({ totalLeads, activeClients, pendingKYC, pendingVerification: pendingVerif, pendingPayments, activeCases, completedCases, expiringDocuments });
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== AUDIT LOG ==========
app.get("/api/audit", async (req, res) => {
  try {
    const { action, entity, limit } = req.query;
    let logs = await listEntities('audit');
    if (action) logs = logs.filter(l => l.action === action);
    if (entity) logs = logs.filter(l => l.entity === entity);
    if (limit) logs = logs.slice(0, parseInt(limit));
    res.json(logs);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

app.post("/api/audit", async (req, res) => {
  try {
    const { action, entity, entityId, userId, details } = req.body || {};
    if (!action || !entity) return res.status(400).json({ error: "action and entity required" });
    const record = await logAudit(action, entity, entityId, userId, details);
    res.status(201).json(record);
  } catch (e) {
    res.status(500).json({ error: e.message });
  }
});

// ========== SPA FALLBACK ==========
app.get("*", (_req, res) => {
  if (fs.existsSync(clientDist)) {
    res.sendFile(path.join(clientDist, "index.html"));
  } else {
    res.sendFile(path.join(publicDir, "index.html"));
  }
});

// ========== GLOBAL ERROR HANDLER ==========
app.use((err, _req, res, _next) => {
  console.error('Unhandled error:', err.message || err);
  res.status(500).json({ error: err.message || 'Internal Server Error', stack: process.env.NODE_ENV === 'development' ? err.stack : undefined });
});

// ========== START ==========
app.listen(PORT, async () => {
  const url = `http://localhost:${PORT}`;
  console.log(`FormaFlow Local running at ${url}`);
  try {
    const open = (await import("open")).default;
    open(url).catch(() => {});
  } catch {}
});
