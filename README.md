# FormaFlow Local

An offline desktop-style app for managing companies, directors, shareholders
and their documents. Everything is stored as plain files in a folder on
**your PC** — no cloud, no internet required after install.

## Folder structure on disk

```
FormaFlow-Data/
└── <Company Name>/
    ├── company.json
    ├── Directors/
    │   └── <Person Name>/
    │       ├── details.json
    │       ├── PAN.pdf
    │       └── Aadhaar.pdf
    ├── Shareholders/
    │   └── <Person Name>/...
    └── Documents/         (company-level files: MOA, AOA, COI…)
```

Default location:

- **Windows:** `C:\Users\<you>\FormaFlow-Data\`
- **Mac / Linux:** `~/FormaFlow-Data/`

To use a different folder, set `DATA_DIR`:

```bash
# Windows (cmd)
set DATA_DIR=D:\MyCompanies && npm run dev

# Mac / Linux
DATA_DIR=/path/to/folder npm run dev
```

## How to run it

1. Install **Node.js 18+** from https://nodejs.org (one-time).
2. Open Command Prompt / Terminal in this `local-app` folder.
3. Run:
   ```
   npm install
   npm run dev
   ```
4. Your browser opens at http://localhost:5173 automatically.

## Storage capacity

Limited only by your PC's free disk space. There is no app-imposed cap.
File upload limit per file: **50 MB** (change `fileSize` in `server.js` if needed).

## Backups

Just copy the `FormaFlow-Data` folder anywhere — to a USB drive, OneDrive,
Google Drive, etc. Everything is plain JSON + your uploaded files.

## Tech stack

- Node.js + Express (backend, file-system storage)
- Multer (file uploads)
- Vanilla HTML + Tailwind CDN (frontend, no build step)

No database. No external services. 100% offline.