# Company to Client Workflow Automation Specification

## Overview
Automate the flow from Company KYC completion → Verification → Client creation

## Current Flow (Manual)
1. User creates Company
2. User adds Directors/Shareholders with documents
3. User uploads KYC documents
4. User manually verifies documents in Verification tab
5. User manually creates Client from verified company

## Desired Flow (Automated)
1. User creates Company
2. User adds Directors/Shareholders with documents
3. User uploads KYC documents → **Automatically creates Verification records**
4. User verifies documents in Verification tab → **When all verified, automatically creates Client**

---

## Implementation Details

### 1. Auto-create Verification Records
**Trigger:** When KYC document is uploaded (status = 'Uploaded')
**Action:** Create verification record automatically

**Backend Changes:**
- File: `server.js` - POST `/api/companies/:name/documents` endpoint
- After creating document, auto-create verification record:
```javascript
await createEntity('verification', {
  documentId: doc.id,
  companyName: name,
  docType: docType,
  status: 'pending',
  verifier: '',
  remarks: ''
})
```

### 2. Auto-create Client on Verification Complete
**Trigger:** When ALL KYC documents for a company are verified
**Action:** Automatically create Client record with company data

**Backend Changes:**
- File: `server.js` - PUT `/api/verification/:id` endpoint
- After updating verification status to 'verified', check if all documents verified:
```javascript
// Check if all documents for this company are verified
const allDocs = await getAllDocumentsForCompany(companyName)
const allVerified = allDocs.every(d => d.status === 'verified')

if (allVerified) {
  // Auto-create client
  const company = await getCompany(companyName)
  await createEntity('clients', {
    clientName: company.name,
    clientType: company.companyType || 'Private Limited',
    mobile: company.companyMobile || '',
    email: company.companyEmail || '',
    status: 'active',
    address: company.registeredAddress,
    city: company.city,
    state: company.state,
    pincode: company.pincode,
    convertedFromCompany: company.name,
    verificationCompletedAt: new Date().toISOString()
  })
  
  // Mark company as converted
  await updateCompany(companyName, { 
    status: 'converted_to_client',
    convertedAt: new Date().toISOString() 
  })
}
```

### 3. Frontend Changes

**CompanyDetail.jsx - Verification Tab:**
- Show verification status for each document
- Add "Verify" button that updates verification status
- Show notification when all documents verified and client created
- Add badge showing "Converted to Client" when completed

**KYC Documents Tab:**
- Show verification status alongside each document
- Color coding: Pending (Yellow), Verified (Green), Rejected (Red)

---

## Database Schema Updates

### Verification Collection
```json
{
  "id": "uuid",
  "documentId": "reference to document",
  "companyName": "company name",
  "docType": "document type",
  "status": "pending | verified | rejected",
  "verifier": "user who verified",
  "remarks": "verification notes",
  "createdAt": "timestamp",
  "updatedAt": "timestamp",
  "verifiedAt": "timestamp (when verified)"
}
```

### Company JSON
```json
{
  "status": "active | converted_to_client",
  "convertedAt": "timestamp",
  "convertedClientId": "reference to client"
}
```

### Client JSON
```json
{
  "convertedFromCompany": "company name",
  "verificationCompletedAt": "timestamp"
}
```

---

## UI Flow Diagrams

### Company Detail Page Tabs:
1. **Company Info** - Basic details
2. **Directors** - Add directors with docs
3. **Shareholders** - Add shareholders with docs
4. **KYC Documents** - Upload company docs → Auto-creates verification
5. **Verification** - Verify docs → Auto-creates client when all verified
6. ~~Workflow~~ (optional, can be removed or kept)

### Status Indicators:
- Company Status Badge:
  - "Active" (orange) - Company created, KYC pending
  - "Under Verification" (blue) - KYC uploaded, pending verification
  - "Converted to Client" (green) - All verified, client created

---

## API Endpoints to Modify

### 1. POST `/api/companies/:name/documents`
**Current:** Creates document only
**New:** Creates document + auto-creates verification record

### 2. PUT `/api/verification/:id`
**Current:** Updates verification status only
**New:** Updates verification + checks if all verified + auto-creates client

### 3. GET `/api/companies/:name`
**New Field:** Return verification status summary
```json
{
  "verificationStatus": {
    "total": 5,
    "verified": 3,
    "pending": 2,
    "rejected": 0,
    "allVerified": false
  }
}
```

---

## Success Criteria
✅ When KYC document uploaded → Verification record auto-created
✅ When all documents verified → Client auto-created
✅ Company status shows "Converted to Client"
✅ User receives success notification
✅ Client appears in Clients list with link back to company
✅ Audit log tracks all automatic actions

---

## Error Handling
- If verification fails, allow re-upload and re-verify
- If client creation fails, log error but keep verification status
- Show clear error messages to user
- Allow manual client creation if auto-creation fails

---

## Testing Checklist
- [ ] Upload KYC document → Verify verification created
- [ ] Verify all documents → Verify client created
- [ ] Check client has correct data from company
- [ ] Check company status updated to "converted_to_client"
- [ ] Check audit logs for all actions
- [ ] Test with partial verification (not all docs verified)
- [ ] Test with rejected documents
- [ ] Test error scenarios

