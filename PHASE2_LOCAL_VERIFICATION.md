# SHAMIKH LABS — Phase 2 Local Verification

**Run:** 2026-12-10 15:51 Asia/Riyadh  
**Scope:** local source and mocked tests only. No Apps Script deployment, Google Drive, Google Sheets, migration, backup, or live deletion was run.

## Findings and local changes

- New domain folders are named from the visible domain name while the internal Domain ID remains in Sheets. Existing saved Drive folder IDs are reused, so this change does not relocate existing folders.
- New records receive a sequential annual ID (`REC-YYYY-###`); legacy IDs are not rewritten. Their folders use `<Record ID> - <title>` and receive `Documentation`, `Code`, `Evidence`, and `References` child folders. Existing records with a stored folder ID continue using that folder.
- Domain README generation now includes editable domain guide scaffolding outside the generated metadata and Knowledge Index markers. Updates replace the marked portion only.
- Template schema validation now checks valid unique field keys, labels, supported types, boolean `required`, and non-empty unique select options. A backend delete-to-Trash action rejects deletion when an active record refers to the template.
- Dashboard metric cards now have mouse and keyboard navigation to their corresponding sections. Appearance preferences persist locally; System follows the OS preference at page load. Arabic selection sets document language and RTL direction but does **not** translate all interface copy.

## Tests run

Command: `node --test tests/auth.test.js tests/phase2.test.js`

- Authentication unit tests: **8 passed** (allowlisted identity, unapproved identity, unavailable/throwing identity, missing allowlist, client-supplied email rejection, endpoint handling).
- Phase 2 unit tests: **4 passed** (supported template field types, malformed/duplicate schema rejection, sequential new IDs while preserving legacy IDs, new folder naming and standard subfolders).
- JavaScript syntax checks: `Code.gs`, inline scripts in `index.html`, and `phase2-ui.js` passed.

These are local unit/syntax checks. They do not establish that the currently deployed Apps Script version or live Drive structure behaves the same way.

## Remaining work / unverified requirements

- No live A–H integration test, browser screenshot, or Drive/Sheets evidence was collected. Those tests would create real records/files, change live indexes, and include permanent deletion scenarios.
- The Trash implementation still lacks safe permanent deletion, complete cascade lifecycle for domains/records, shared-resource reference tracking, and robust partial-operation recovery. No permanent-delete action was added.
- Template editing/deletion controls are not complete in the frontend; the backend schema validation and guarded delete action exist locally only.
- The interface language selector currently changes `lang` and direction only. Full Arabic/English translations, bidi handling throughout views, and complete document direction behavior remain unfinished.
- The root README guide, complete resource organization/reference model, Dashboard cross-view verification, and end-to-end synchronization have not been fully implemented or verified.
- Deployment and GitHub Pages remain unchanged. Upload these local source changes only after review; updating Apps Script requires a new deployed version before the live site can use them.

