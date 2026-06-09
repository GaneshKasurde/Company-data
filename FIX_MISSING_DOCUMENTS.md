# Fix Missing Documents in Directors & Shareholders Tabs

## Issue
Documents are not showing in the Directors and Shareholders tabs because the `files` array was not included when syncing client data.

## Solution
I've updated the server code to include files when syncing. Now you need to:

### Step 1: Restart Your Server
Stop your current server (Ctrl + C in the terminal where it's running), then restart:
```bash
npm run dev
```
or
```bash
node server.js
```

### Step 2: Call the Sync Endpoint Again
Open a new terminal and run this command:

**PowerShell:**
```powershell
Invoke-WebRequest -Uri "http://localhost:5173/api/clients/2c0acf2d-e794-41c2-9206-8039cd2fc4b3/sync-from-company" -Method POST -ContentType "application/json" -UseBasicParsing
```

**Or use curl (if installed):**
```bash
curl -X POST http://localhost:5173/api/clients/2c0acf2d-e794-41c2-9206-8039cd2fc4b3/sync-from-company
```

### Step 3: Hard Refresh Browser
Press `Ctrl + Shift + R` in your browser

### Step 4: Check Directors/Shareholders Tabs
1. Go to Clients → Click client → Directors tab
2. You should now see documents listed under each director
3. Go to Shareholders tab
4. You should now see documents listed under each shareholder

## What Was Fixed

### Backend Changes (server.js)

#### 1. Sync Endpoint (line ~870-895)
Added code to collect files for directors and shareholders:
```javascript
// Get all files in director folder
const dirFiles = await listFiles(path.join(directorsPath, dirName));
dirDetails.files = dirFiles.filter(f => f !== 'details.json');
```

#### 2. Auto-Convert Logic (line ~1185-1210)
Same fix for future client conversions

### Expected Result

#### Before:
```json
{
  "directorName": "Pranav Pathak",
  "files": []  // Empty
}
```

#### After:
```json
{
  "directorName": "Pranav Pathak",
  "files": [
    "Pranav - AADHAR & PAN CARD.pdf",
    "PRANAV.jpeg",
    "PRANAV- Lightbill.jpeg"
  ]
}
```

## Visual Result

After syncing, the Directors tab should show:

```
┌─────────────────────────────────────────────────┐
│ Pranav Pathak                                   │
│ DIN: 10246681    PAN: AQBPP6162F               │
│ Email: pranavp83@gmail.com                      │
│ Phone: 9890196756                               │
│                                                 │
│ Documents (3)                                   │
│ [📄 Pranav - AADHAR & PAN CARD.pdf]            │
│ [📄 PRANAV.jpeg]                                │
│ [📄 PRANAV- Lightbill.jpeg]                    │
└─────────────────────────────────────────────────┘
```

## Troubleshooting

### If documents still don't show:
1. Check server console for errors
2. Verify the sync command returned success
3. Check browser console (F12) for errors
4. Try hard refresh again (Ctrl + Shift + R)

### To verify sync worked:
Check the client file:
```bash
type "C:\Users\User\FormaFlow-Data\clients\2c0acf2d-e794-41c2-9206-8039cd2fc4b3.json" | findstr "files"
```

Should show files arrays for directors and shareholders.

## Files Modified
- `c:\formaflow-local\server.js`
  - Lines ~870-895: sync-from-company endpoint
  - Lines ~1185-1210: auto-convert verification endpoint

---

## Quick Steps Summary

1. **Stop server** (Ctrl + C)
2. **Start server** (`npm run dev`)
3. **Run sync command** (see Step 2 above)
4. **Hard refresh browser** (Ctrl + Shift + R)
5. **Check Directors/Shareholders tabs** ✅

---

The documents should now appear! 🎉
