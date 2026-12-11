# Avisoft BDA & Staff Augmentation Management Platform

A centralized web application combining **BDA CRM + Applicant Tracking System (ATS) + Vendor Management System (VMS) + Commercial & Margin Tracking**, hosted on **GitHub Pages** and backed by **Google Sheets + Google Drive** via a single-file **Google Apps Script (`google-apps-script/Code.gs`)**.

## Live URL (GitHub Pages)
`https://divyanshu2074.github.io/avisoft_staffaugmentation_management/`

---

## Key Capabilities

1. **Dashboard & Smart Alerts**: Active requirements, profiles received/submitted, interviews today, pending client feedback, overdue vendor responses, and monthly gross spread.
2. **Requirements / JD Tracker**: Upload JDs in **PDF, DOC, DOCX, or TXT** -> AI/Smart extraction -> Review & Save (`REQ-001`) -> Attach original JD to Google Drive -> Track status (`Open`, `Active`, `On Hold`, `Partially Fulfilled`, `Closed`, `Cancelled`).
3. **Candidate Management & Multi-Submission Tracking**: Upload resumes (**PDF, DOC, DOCX, TXT**) -> Select Requirement & Source (`Vendor`, `Freelancer`, `Internal`, `Direct`) -> AI resume parsing -> **Automatic Duplicate Detection** (email, phone, LinkedIn, name) that preserves prior submissions and ownership -> **JD-to-Resume AI Match Score** (matching skills, missing skills, experience gap).
4. **17-Stage Candidate Pipeline & Multi-Round Interviews**: Immutable status timeline (`Profile Received` through `Joined` / `Dropped`) with remarks, client feedback, rejection reasons, follow-up dates, and L1/L2/Client interview scheduling.
5. **Vendor & Freelancer Management**: Centralized partner database, technical expertise, performance ratios (shared, profiles, shortlisted, selected, shortlist %), and **AI Vendor Recommendations** for any JD.
6. **Requirement Sharing Tracker**: Track every vendor a requirement is shared with, expected response dates, overdue highlights, and profile counts.
7. **Client Management**: Complete client CRM with linked requirements, submitted candidates, hiring status, budgets, and meeting/communication logs.
8. **Commercial & Budget Management**: Client-side and vendor-side rates, payment terms, GST applicability, negotiation history log, and automatic **Gross Spread** and **Gross Spread %** calculations.
9. **Bench Resources Database**: Searchable vendor bench pool with instant matching against open requirements.
10. **Global Search & 360° Complete History**: Instant search across Candidate name, phone, email, `CAN-ID`, `REQ-ID`, vendor, client, skills, or budget.
11. **Reports & Excel Import/Export**: Requirement, Candidate Funnel, Vendor Performance, and Commercial reports + one-click `.xlsx` export and bulk `.xlsx/.csv` import with sample templates.
12. **Role-Based Access & Gemini AI (Optional)**: Works out-of-the-box with built-in smart parsers, plus optional Gemini API key in Settings for LLM extraction.

---

## Google Sheets + Google Apps Script Setup (5 Minutes)

All backend database logic lives in a single file: **[google-apps-script/Code.gs](./google-apps-script/Code.gs)**.

1. Go to [Google Sheets](https://sheets.google.com) and create a new spreadsheet (e.g., `Avisoft BDA Database`).
2. In the menu bar, click **Extensions → Apps Script**.
3. Delete any default code in `Code.gs`, copy the entire contents of `google-apps-script/Code.gs`, and paste it into the editor. Press **Ctrl+S** to save.
4. *(Optional)* Set `SECRET_TOKEN` inside `Code.gs` if you want token-authenticated requests.
5. In the Apps Script toolbar, select `setupDatabase` from the function dropdown and click **Run** once to authorize Google Sheets & Google Drive permissions and automatically create all 14 database tabs (`Clients`, `Requirements`, `Vendors`, `RequirementShares`, `Candidates`, `Submissions`, `Interviews`, `Commercials`, `BenchResources`, `FollowUps`, `ActivityLogs`, `Documents`, `Users`, `AppSettings`).
6. Click **Deploy → New deployment**:
   - Type: **Web app**
   - Description: `Avisoft BDA API v1`
   - Execute as: **Me**
   - Who has access: **Anyone**
7. Copy the generated **Web App URL** (ends with `/exec`).
8. Open the web application → **Settings & Users** → paste the Web App URL → click **Test, Initialize 14 Tabs & Connect**.

---

## Local Development

```bash
npm install
npm run dev
```

Build for production:

```bash
npm run build
```

## GitHub Pages Deployment

The repository includes `.github/workflows/deploy.yml`, which automatically builds and deploys `dist/` to GitHub Pages on every push to `main` (with `enablement: true` on `actions/configure-pages@v5`).
Ensure **Settings → Pages → Build and deployment → Source** is set to **GitHub Actions** in your GitHub repository if not automatically enabled.
