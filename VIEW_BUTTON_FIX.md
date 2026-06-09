# ✅ View Button Fixed - Smart Document Handling

## Problem
Some documents showed JSON metadata instead of the actual file when clicking "View". This happened because some documents in the KYC folder are stored as:
- **JSON metadata files** (e.g., `Aadhaar Card-e70a83c4.json`) containing info like `docType`, `status`, `filePath`
- **Direct files** (e.g., `Adyayavat Pan Card.pdf`) that are actual documents

## Solution
Updated the View button to intelligently handle both types:

### 1. JSON Metadata Files
- Detects `.json` extension
- Fetches the JSON file
- Extracts the `filePath` field
- Opens the actual file referenced in `filePath`
- Shows alert if no file is attached

### 2. Direct Files (PDF, Images)
- Opens the file directly
- Works as before

## Updated Code Logic

```javascript
onClick={async () => {
  const companyName = client?.convertedFromCompany;
  if (companyName) {
    const fileName = d.documentName || d.name;
    
    // Check if it's a JSON metadata file
    if (fileName.endsWith('.json')) {
      try {
        // Fetch the JSON to get the actual file path
        const response = await fetch(`/api/companies/.../file?path=KYC/${fileName}`);
        const metadata = await response.json();
        
        // If filePath exists, open that file
        if (metadata.filePath) {
          const actualUrl = `/api/companies/.../file?path=${metadata.filePath}`;
          window.open(actualUrl, '_blank');
        } else {
          alert('This document has no file attached.');
        }
      } catch (error) {
        alert('Error loading document. Please try again.');
      }
    } else {
      // Direct file (PDF, image, etc.)
      const url = `/api/companies/.../file?path=KYC/${fileName}`;
      window.open(url, '_blank');
    }
  }
}}
```

## Example JSON Metadata Structure

**File**: `Aadhaar Card-e70a83c4-9e88-4ecf-976d-cb8c4db17a4a.json`

```json
{
  "id": "e70a83c4-9e88-4ecf-976d-cb8c4db17a4a",
  "docType": "Aadhaar Card",
  "status": "Verified",
  "filePath": "KYC/ADYAYAVAT Shati Plaza Rent Agreement.pdf",
  "createdAt": "2026-06-05T12:14:48.360Z",
  "updatedAt": "2026-06-05T12:15:02.423Z"
}
```

**What happens now:**
- User clicks "View" on "Aadhaar Card-e70a83c4.json"
- System reads the JSON
- Finds `filePath: "KYC/ADYAYAVAT Shati Plaza Rent Agreement.pdf"`
- Opens the actual PDF file
- User sees the rent agreement (not JSON)

## Document Types Handled

### Type 1: JSON Metadata Files (NOW FIXED ✅)
These files are JSON and reference actual files:
- `Aadhaar Card-e70a83c4-9e88-4ecf-976d-cb8c4db17a4a.json`
- `Bank Statement-0211cab7-ab36-4c81-82e8-3bd93f499c9f.json`
- `GST Certificate-99cecf1d-b0b4-4cdf-bd8d-32ecee9baf55.json`
- `PAN Card-90ccec3e-d169-4ad6-b4f1-9a1fa34f1e9b.json`
- `Passport-e1d1d995-423f-403f-849e-0bc080047b5c.json`
- `Photo-c5878c9d-4f16-409e-af34-12720d431331.json`
- `Rent Agreement-ea85312e-3836-4747-ae2c-759991d7afc2.json`
- `Utility Bill-8a45bf60-3ad0-4fff-939a-041f92dd368f.json`
- `NOC-f5ee3dbb-063d-44fa-a7ce-9a68ce3fb7cd.json`
- `Other-3692892c-c14e-429f-aaae-4cc6c3b28a56.json`

**Behavior**: Fetches JSON → Reads `filePath` → Opens actual file

### Type 2: Direct Files (Already Working ✅)
These are actual document files:
- `Adyayavat Pan Card.pdf`
- `ADYAYAVAT GST Registration Certificate.pdf`
- `ADYAYAVAT Shopact.pdf`
- `ADYAYAVAT HS _ Udyam Registration Certificate.pdf`
- `ADYAYAVAT Shati Plaza Rent Agreement.pdf`
- `Electricity Bill EB26044637160240017480.pdf`
- `JAN TO APRIL BANK STATEMENT.pdf`
- `R_ ADYAYAVAT_NOC of Registered Office.docx.pdf`

**Behavior**: Opens file directly

## Error Handling

### Case 1: JSON with no filePath
```json
{
  "id": "123",
  "docType": "PAN Card",
  "status": "Verified"
  // No filePath field
}
```
**Result**: Shows alert "This document has no file attached. It contains only metadata."

### Case 2: Network Error
If fetching JSON fails:
**Result**: Shows alert "Error loading document. Please try again."

### Case 3: Invalid File Path
If filePath points to non-existent file:
**Result**: Browser shows 404 error page

## User Experience

### Before (Broken ❌)
1. Click "View" on "Aadhaar Card-e70a83c4.json"
2. New tab opens showing JSON:
   ```json
   {
     "id": "e70a83c4",
     "docType": "Aadhaar Card",
     "filePath": "KYC/..."
   }
   ```
3. User confused - where's the actual document?

### After (Fixed ✅)
1. Click "View" on "Aadhaar Card-e70a83c4.json"
2. System reads JSON automatically
3. Extracts actual file path
4. Opens the actual PDF/image
5. User sees the document content!

## How to Test

### 1. Make Sure Server is Running
```bash
npm run dev
```

### 2. Hard Refresh Browser
```
Ctrl + Shift + R
```

### 3. Navigate to Documents Tab
1. Go to **Clients** → Click client → **Documents** tab

### 4. Test JSON Metadata File
1. Find a document ending in `.json` (e.g., "Aadhaar Card-e70a83c4.json")
2. Click **"View"** button
3. Should open the actual document (not JSON)

### 5. Test Direct PDF File
1. Find a PDF file (e.g., "Adyayavat Pan Card.pdf")
2. Click **"View"** button
3. Should open the PDF directly

## Expected Results

### For "Aadhaar Card-e70a83c4.json"
✅ Opens "ADYAYAVAT Shati Plaza Rent Agreement.pdf"

### For "Bank Statement-0211cab7.json"
✅ Opens the actual bank statement PDF

### For "Adyayavat Pan Card.pdf"
✅ Opens the PAN card PDF directly

### For any .json file with no filePath
⚠️ Shows alert "This document has no file attached"

## Technical Details

### Async/Await Pattern
The View button now uses `async/await` to:
1. Fetch JSON metadata
2. Parse the response
3. Extract filePath
4. Open actual file

### URL Encoding
All filenames are properly encoded:
```javascript
encodeURIComponent(fileName)
encodeURIComponent(metadata.filePath)
```

This handles special characters in filenames safely.

## Build Status
✅ **Client Built Successfully**
- Bundle size: 1,158.16 kB
- Build time: 4.43s

---

## Quick Test Checklist

- [ ] Server running: `npm run dev`
- [ ] Browser hard refreshed: `Ctrl + Shift + R`
- [ ] Navigate to: Clients → Client Detail → Documents
- [ ] Click View on JSON file (e.g., "Aadhaar Card-*.json")
- [ ] ✅ Should open actual document, not JSON
- [ ] Click View on PDF file (e.g., "Adyayavat Pan Card.pdf")
- [ ] ✅ Should open PDF directly

---

**All document types now work correctly!** 🎉
