# SHAMIKH LABS

Personal technical knowledge and engineering workspace. The current local build remains plain HTML, CSS, JavaScript, and Google Apps Script; Google Sheets stores metadata and indexes, while Google Drive stores files and generated Markdown.

## Files

- `index.html` — legacy v4 interface plus the Phase 2 compatibility shell.
- `phase2-ui.js`, `phase2-ui.css` — domains, templates, search, resources, trash, backup controls, and mobile navigation.
- `Code.gs` — Apps Script API, access checks, additive schema, generated documentation, migration, and recovery functions.
- `PHASE1_AUDIT.md` — source-level baseline and migration assessment.

## Setup

1. Publish `index.html`, `phase2-ui.js`, and `phase2-ui.css` together at the GitHub Pages site root. Keep `Code.gs` in the existing Apps Script project; the project directory does not include a deployment tool or Apps Script manifest.
2. In Apps Script Script Properties, set `SPREADSHEET_ID` to the existing spreadsheet ID and `SHAMIKH_ROOT_FOLDER_ID` to the existing private workspace root folder ID. Do not point the code at an unreviewed/shared folder.
3. In the Apps Script editor, run `configureAuthorizedUser` with the one authorized Google account email. This writes only the allowlisted email to Script Properties.
4. Deploy the web app so it runs as **the user accessing the web app**, and allow signed-in Google users to reach the web app. The backend then applies the email allowlist on every protected request. A deployment that runs as the developer returns no active user email and is denied.
5. Run `initializeShamikhLabs` once from Apps Script. It adds namespaced `SL_*` tabs, seeds initial domain records only if the domain table is empty, and builds the initial metadata index. Existing tabs and columns are retained.
6. Copy the new `/exec` URL into **Settings → Apps Script Web App URL → Save & connect**. The frontend intentionally has no default endpoint; the previously embedded endpoint was not verified or safe to keep as the default.
7. Confirm Google Sheets access and that Drive reports `connected` after a root folder is configured. Review Drive folder permissions before uploading or running migration.

## Migration

After a backup and permissions review, run `migrateLegacyRecords` repeatedly until it returns `complete: true`. It processes at most 10 records per run, stores a recovery cursor, and creates a backup before its first changes. The migration preserves record IDs, document IDs, and evidence file IDs while mapping categories to stable domain IDs and reorganizing indexed files. If a batch reports errors, correct the cause and rerun; it keeps the cursor at that batch.

The backup function supports a primary Drive ZIP up to 35 MiB and a validation-only restore check. It does not apply a restore, create a local ZIP, or write to a secondary Drive account. See [MIGRATION_GUIDE.md](MIGRATION_GUIDE.md) and [KNOWN_LIMITATIONS.md](KNOWN_LIMITATIONS.md).

## Operational security

Do not use the old deployment until its settings and code have been reviewed. Source changes here do not update a deployed Apps Script version. New uploads are rejected unless their destination folder is effectively private; Drive access must be tested under the signed-in account before use. The app uses Google account identity, not a custom password/session system.

