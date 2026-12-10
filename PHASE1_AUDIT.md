# SHAMIKH LABS — Phase 1 Project Audit & Architecture Roadmap

**Audit date:** 2026-12-07  
**Scope:** Source-level inspection of the files available in the shared project directory.  
**Execution boundary:** No application code or operational data was intentionally changed. This report is the only intended project artifact.

## Executive summary

The checked-out project directory contains two root files: `index.html` (39,555 bytes) and `Code.gs` (33,812 bytes). It does not contain a visible README, package manifest, test suite, workflow, separate frontend assets, or a documentation directory. The product is a single-page HTML/CSS/JavaScript interface calling a Google Apps Script web app, with Sheets metadata and Drive/Docs storage. This is a viable low-cost foundation for the intended personal workspace, and the existing records and document workflow should be preserved.

This is a source-only audit, not a live-system verification. The local command runner briefly became unavailable because the host reported no disk space; it recovered and both source files were subsequently read in full. The report was saved after recovery. Git status/remotes remain unavailable because `git` is not installed in the environment. No claim is made that a deployment, spreadsheet, Drive folder, or record was reached.

## A. Project inventory

| Area | Verified in available directory | Status / limitation |
|---|---|---|
| Frontend | `index.html`, one document with embedded CSS and JavaScript | No separate HTML/CSS/JS files were present in the file inventory. |
| Backend | `Code.gs` | Apps Script source present; complete reread was blocked. |
| Configuration | API URL default and localStorage override in `index.html`; server configuration/constants in `Code.gs` | No separate environment or deployment config file appeared in the inventory. |
| Documentation | None in the root inventory | No existing documentation directory to reuse. |
| Tests | None in the root inventory | No tests were visible; not run. |
| Deployment | No workflow files in the inventory | GitHub Pages and Apps Script deployments cannot be verified locally. |
| Integrations | Google Apps Script, Sheets, Drive, Docs are referenced in source | Live authorization and service state were not inspected. |
| Git | Not verified | `git` executable was unavailable; repository status, remotes, and history are unknown. |

The root listing and `rg --files` reported `index.html` and `Code.gs` only. Hidden or remote deployment assets may exist outside this checked-out directory.

## B. Existing functionality matrix

“Implemented” below means source code for the capability was identified, not that it was executed successfully.

| Capability | Assessment | Evidence / qualification |
|---|---|---|
| Dashboard | Implemented but not verified | `index.html` renders totals from in-memory `records`, `evidence`, and `activity`; bootstrap data is capped by backend reads. |
| Knowledge, skills, experiments | Implemented but not verified | Forms and record cards; `Code.gs` `handleSaveRecord`, `readRecords`. |
| Record identity and editing | Implemented but not verified | Backend ID generation and row lookup/update helpers; source preserves a submitted ID on update. |
| Categories/domains | Partially implemented | Current values are categories (`CONFIG.DOMAINS`) and frontend strings, not stable domain entities with IDs/status/folder/readme references. |
| Record documentation | Implemented but not verified | Google Docs builder and per-record document metadata; Markdown output not identified. |
| Evidence upload | Partially implemented; source defect identified | Browser base64 upload, 5 MiB client and server limits; backend MIME/extension allowlist and Drive operations. `openUpload()` at `index.html:38` calls `reset()` on an element looked up by a URL as an ID; this returns null and throws before opening the modal. No live upload tested. |
| Record-evidence linking | Partially implemented | Upload accepts record ID; the evidence selector supports unlinked items. Source indicates reconciliation of missing file URLs. Central resource model and multi-record relationships are not evidenced. |
| Search | Partially implemented | Frontend filters loaded records by title/summary/category/tags and evidence by name/description/title. Global Enter search redirects to Knowledge only; backend bootstrap is bounded (500 records, 500 evidence, 200 activity). No pagination or server query was evidenced. |
| Activity log | Implemented but not verified | Backend activity helper/read path; frontend displays fetched activity. Retention and completeness are unknown. |
| Reports | Implemented but not verified | HTML report generation, download, print and Drive save hooks identified. Report uses currently loaded data, not necessarily the entire library. |
| Deep links | Partially implemented | `buildDashboardRecordUrl_` exists in backend; full behavior was not re-read or tested. |
| Responsive layout | Implemented but not verified | Embedded CSS has breakpoints at 1100px and 760px; mobile menu/sidebar behavior present. No device/browser test. |
| Authentication/authorization | Significant risk / redesign required | Settings explicitly disclose “Open Access Mode”; web-app URL is embedded as default and requests use JSONP/POST polling. No user identity or authorization layer was identified. Backend upload explicitly calls `setSharing(ANYONE_WITH_LINK, VIEW)` for each file when permitted. |
| Pending operation status | Implemented but not verified | `doPost` and status handler plus CacheService request status; operation lifecycle and expiration need review. |
| Duplicate detection | Implemented but not verified | Backend hashes upload bytes with SHA-256 and checks existing evidence rows for the same hash and record ID before creating a file. The global script lock serializes POST handlers, reducing concurrent duplicate races. No live duplicate test was run. |
| Trash, restore, permanent delete | Missing in inspected UI/source inventory | No relevant capability identified in available source excerpts. Confirm in complete source review. |
| Templates and relationships | Missing / redesign | No template, typed relation, or domain entity structure identified. |
| Backup/restore | Missing / redesign | No backup/restore workflow identified. |
| Markdown and README indexes | Missing / redesign | Current record documentation is Google Docs; target requires Markdown-primary docs. |
| Mobile bottom navigation | Requires redesign | Current source indicates sidebar toggle, not the specified five-destination bottom bar. |

## C. Current architecture

The frontend is a self-contained single page. CSS, page structure, state, rendering, event handling, and transport logic are embedded in `index.html`. The frontend fetches initial data through JSONP (`bootstrap`) and sends mutations using a hidden form targeting an iframe, then polls the `status` action. An Apps Script web app handles GET/POST actions. GET actions are `bootstrap`, `status`, `ping`, and `categories`; unknown GET actions return a generic running response. POST actions include record save (aliases), evidence upload, `safe_link`, reconcile (aliases), report save (aliases), and ping. POST replies immediately with `{ok, accepted, requestId, result}` while status is cached for up to six hours under a script-wide key. Cache misses return `processing`, including expired/unknown IDs, so polling eventually times out rather than distinguishing those cases. `Code.gs` contains configuration and headers, sheet helpers, record/evidence/activity readers, Drive folder helpers, Google Docs generation, record save, evidence upload, safe-link/reconcile helpers, report save, initialization, and document retry utilities.

Sheets are the metadata layer. The backend ensures record, evidence, and activity sheets/headers and appends missing headers, preserving existing columns/order. However, `getSpreadsheet()` creates a spreadsheet if its configured ID is absent/unavailable, and `handleBootstrap()` calls sheet-creation helpers; a read/bootstrap can therefore create or initialize storage instead of being read-only. Drive contains a root folder, per-type/category folders for Docs, a central evidence folder, and reports folder. `getRecordFolder()` derives its path from mutable type/category names. Evidence upload explicitly attempts to make every file viewable by anyone with its link. Google Docs are currently the generated per-record documents. GitHub Pages hosting is specified by the product request, but no repository metadata or deployment workflow was available to confirm it. The frontend embeds a concrete Apps Script `/exec` URL as a default, and also permits a localStorage override.

Known bottlenecks and defects from inspected source: all data is bootstrapped into client memory with fixed limits; readers return only the newest 500 records/evidence and 200 activity items, with no pagination; search is client-side; upload encodes the full file as base64 and uses a 5 MiB cap; JSONP query parameters and URL configuration create exposure/length constraints; a mutation is a multi-step Sheet/Drive/Docs operation with partial failure; category folder organization uses mutable names and can collide; and open URL access is explicitly acknowledged in settings. `openUpload()` has a concrete broken selector and will throw before displaying the upload form. `doPost()` takes one script-wide lock for all writes and holds it while Google Docs and Drive operations execute, creating contention and up to 30 seconds of lock wait. `readRecords()` falls back from `record_id` to `id`, but `findRecordRow()` searches only `record_id`; legacy rows identified solely by `id` may be displayed but fail to update in place. The frontend allows title length 180 while the backend has no corresponding title length validation. Existing MIME validation allows a MIME from the allowlist regardless of filename extension; type metadata is caller-supplied, so this is not content inspection. The default report uses the loaded subset, not a complete report when there are more than 500 records.

## D. Target architecture recommendation

Preserve the current hosting and Google services initially. Keep Sheets as authoritative metadata and Drive as binary/document storage. Refactor only after adding backups and compatibility tests.

**Metadata tables, additive to existing sheets:**

- `Domains`: `domain_id` (immutable), `name`, `description`, `status` (`active`/`archived`), `created_at`, `updated_at`, `drive_folder_id`, `readme_file_id` or stable reference.
- `Records`: preserve all legacy columns and IDs; add `domain_id`, `primary_classification`, keywords, lifecycle status, resource-folder ID, Markdown file ID/path, deletion metadata, version/update metadata as needed. Do not replace `category` until an explicit mapping and rollback plan exists.
- `Resources`: stable resource ID, Drive file ID, name, MIME type, size, checksum, description, created timestamp, uploader, lifecycle status, and source/record/domain association.
- `RecordResources`: relation rows to allow one resource to relate to multiple records without duplicating file metadata.
- `Relationships`: stable relationship ID, source/target record IDs, relation type, timestamps, optional notes.
- `Templates`: template ID, name, record type, schema/version, active/archive status, fields and defaults.
- `Activity` and `Operations`: retain current activity schema compatibly; add operation/request IDs, stage, timestamps, retryability, and sanitized error information if required.

Every record retains its ID. A domain has a stable ID independent of its display name. Prefer Drive IDs and stored references over reconstructing identity from mutable folder names. Domain archive changes domain status only. Record trash should set a deletion timestamp/status and preserve files; permanent purge must be a separately authorized, delayed operation with an export/restore path.

Each domain folder can contain a README/index and record folders; each record folder contains generated Markdown, resources, and optionally a legacy Google Doc during transition. Google Docs stay linked and untouched until Markdown parity is confirmed. Generate Markdown deterministically from Sheet metadata and update it idempotently; use file IDs to update the same file. Search should use normalized metadata and pagination in Apps Script first; Drive full-text search can be a later supplement, not the source of truth.

Apps Script web apps have execution/runtime, service quota, payload, and concurrency constraints that vary by account and change over time. Before implementation, verify current official Google limits and the actual deployment identity/permissions. For larger uploads or sustained search/backup loads, assess resumable uploads or a separately authorized service only if measured limits require it. Never expose a service credential in frontend code. For a one-user system, prefer verified Google account identity and an allowlisted user email if the Apps Script deployment mode supports it reliably; otherwise put the API behind a small authenticated proxy or choose a hosting/API arrangement with explicit identity. The web-app URL alone is not authentication.

## E. Data migration assessment

The safest migration is additive and reversible. Preserve the existing spreadsheet, sheet rows, record IDs, Docs, evidence files, and original URLs. Start with read-only inventory exports and a complete backup of Sheets plus Drive file metadata/content where permissions allow. Produce a manifest with IDs, hashes, parent folders, and associations before changing anything.

1. Snapshot each existing sheet, schema/header order, row count, and all record IDs; export as versioned CSV/JSON and retain original spreadsheet.
2. Inventory Drive folders/files and Docs; capture IDs, URLs, parent IDs, timestamps, checksums where accessible, and current permissions. Do not move or rename originals.
3. Create a mapping table from legacy category/domain string to a newly assigned stable domain ID. Preserve unknown values in an “Unmapped” review set; never guess silently.
4. Identify evidence-to-record associations from existing record IDs and sheet references. Keep unlinked items unlinked and report ambiguities.
5. Add new columns/tables without renaming or deleting legacy columns. Deploy code that reads both old and new fields, writing both during a defined compatibility window.
6. Generate Markdown into new record folders or a staging location, recording the source row/version and Markdown file ID. Keep existing Docs and URLs intact; optionally add cross-links only after review.
7. Reconcile by comparing counts, stable IDs, hashes, links, row values, and sampled document content. Verify every exception in a migration report before enabling writes to the new model.
8. Enable new workflows behind a reversible feature/config switch. Retain rollback code and the untouched backup through an agreed retention period.

Key risks: ambiguous category mappings; duplicates or missing IDs; inaccessible/trashed Drive files; existing evidence without record IDs; name collisions in folders; Docs generation partial failures; and quotas/timeouts during bulk processing. Use small batches, resumable checkpoints, idempotent operations, and an explicit recovery rehearsal. No migration was performed during this audit.

## F. Security assessment

| Risk | Why it matters | Mitigation / fit |
|---|---|---|
| Open Access Mode | Anyone with the web-app URL may access or modify data, as the UI itself states. | High priority: restrict deployment and verify caller identity/allowlist; if not reliable in Apps Script, add an authenticated proxy. Requires deployment owner authorization and an identity decision. |
| Hard-coded deployment URL | Reveals the endpoint and couples published frontend to one deployment. | Not a secret by itself, but amplifies open-access risk. Move endpoint to deployment config and avoid publishing sensitive data in query strings. |
| JSONP reads | Script injection transport executes returned JavaScript in the page context and has no normal CORS controls. | Replace with authenticated fetch/API transport when deployment permits; validate callback/action and never return unsafe content. Apps Script constraints may require proxy. |
| Arbitrary file upload | User-supplied file content can consume storage and may carry risky content. | Enforce backend size/type checks, quotas, ownership, safe filenames, malware policy appropriate to use; client-side 5 MiB check is not a control. Source indicates allowlists, complete verification pending. |
| Sensitive information in records | Workspace may contain commands, configs, and research. | Define data classification, Drive sharing policy, least privilege, account security, and avoid secrets. Confirm actual sharing externally. |
| HTML rendering/report | Dynamic data is interpolated into HTML. Escaping helpers are present in frontend; report and all server-produced fields need complete context-safe review. | Audit every interpolation and link scheme; encode by context and reject unsafe URLs. |
| Concurrency/duplicate writes | Sheet/Drive/Docs multi-step writes may race or leave partial results. | Inspect LockService usage and idempotency keys; apply locks to narrow critical sections, unique operation IDs, checkpointing, reconciliation. Exact current behavior not verified. |
| Error/status cache | Polling and cached status may expire or disclose data if request IDs are guessable/reused. | Use high-entropy IDs, bind status to caller, sanitize errors, define retry and expiry behavior. Full code review needed. |

## G. Implementation roadmap

The exact file list below is expected to change after full source review. Keep each phase separately deployable and rollbackable.

| Phase | Objective and changes | Likely files / data | Risks, tests, acceptance, recovery |
|---|---|---|---|
| 0. Access and baseline | Resolve API exposure; document deployment owner/access; snapshot Sheets/Drive and capture baseline counts/config. | `Code.gs`, `index.html`, existing services; no schema change initially. | Risk: deployment changes lock out owner. Test identity matrix, backups and restore. Accept only with one authorized user and verified rollback. Restore prior deployment/config. |
| 1. Contract and reliability | Centralize client API calls, normalize errors, validate input server-side, operation IDs/status, retry/partial-failure handling, Locks where needed. | Existing two files; additive operation metadata if needed. | Test every existing action, malformed payloads, retries, concurrent saves, partial Docs failure. Feature-flag and retain old API behavior. |
| 2. Additive domain/resource schema | Add stable domain IDs and dynamic domain management; add resource and relation metadata; preserve category and legacy rows. | `Code.gs`, current Sheet plus new tabs/columns, frontend config UI. | Test ID immutability, archive/restore, unknown legacy categories, no duplicate folder creation. Back out by disabling new actions; retain additive schema. |
| 3. Mobile-first navigation and reusable UI | Separate API/state/rendering concerns; add specified five-item mobile navigation, accessible menus/forms, no-overflow layouts. | `index.html`, optionally split into `styles.css` and JS modules only if deployment supports it. | Browser/device tests, keyboard and touch checks, desktop regression. Restore previous published artifact. |
| 4. Search, pagination, and browsing | Server-side paginated list/search, domain filters, resource and relationship browsing; preserve current filters. | Frontend, `Code.gs`; indexes/normalized columns as justified. | Test boundary pages, special characters, large library latency and result counts. Keep client-filter fallback until accepted. |
| 5. Markdown generation and Drive structure | Generate/update per-record Markdown and domain README indexes idempotently; stage new folders and preserve legacy Docs. | `Code.gs`, additive Drive files/IDs, optional frontend links. | Test Arabic/English/code formatting, repeated updates, partial failures and link integrity. Do not move/delete originals; disable generator on rollback. |
| 6. Templates and relationships | Add editable templates and typed record links; interface for related records/resources. | Frontend, `Code.gs`, additive `Templates`/`Relationships` tabs. | Test referential integrity, archive behavior, template versioning. Disable UI/API and retain rows for rollback. |
| 7. Trash, reports, backup/restore | Soft delete, restore, delayed purge only if approved; complete reports and repeatable backup/restore. | Frontend, `Code.gs`, status fields/tabs, Drive backup destination. | Test restore rehearsal, permissions, duplicate detection, reports against paginated full data. Restore from immutable snapshot; purge remains disabled absent explicit approval. |
| 8. Cutover and deprecation | Verify parity, migrate selected users/data (one user), then deprecate legacy Docs workflows only after acceptance. | Deployment/config, migration scripts, all schema additions. | Full reconciliation and recovery rehearsal; acceptance by counts, IDs, links, samples, and error-free operation window. Revert frontend/deployment and retain legacy references. |

Tests in this plan are proposed future verification; no tests were run for this audit.

## H. Unresolved decisions requiring user approval

1. What is the authoritative single-user identity and acceptable sign-in method? Can the current Apps Script deployment be restricted to that account, or is an authenticated proxy acceptable if not?
2. What should happen to legacy Google Docs after Markdown parity: retain indefinitely, retain for a defined period, or later archive? No legacy file should be deleted without an explicit decision.
3. Should resources be permitted to link to multiple records and domains? The recommended relation table supports this.
4. What retention period should apply to trash and backups, and is permanent deletion ever desired?
5. Which Drive sharing model and backup destination are approved (private account drive, shared drive, or another owned location)?

## I. Final recommendation

Do not start with a redesign or migration. First recover a complete source/deployment inventory, verify the live endpoint and service ownership without changing them, and take/read back a full backup. Address open access as the highest-priority risk. Then harden the API and add stable domain/resource metadata compatibly; only after that should mobile UI, search, Markdown generation, relationships, trash, and backup/restore be introduced in reversible stages. Preserve the current Sheet, IDs, Docs, evidence, and deployment until parity is proven.

## Verification boundary and outstanding audit work

Directly verified: two root source files and their sizes; complete source bodies; embedded single-file frontend structure; UI and functions; Apps Script GET/POST dispatch; LockService/CacheService use; SHA-256 duplicate check; Drive sharing call; fixed bootstrap limits; upload limits; category-based schema; and the broken upload modal selector.  
Inferred from source: intended integration flow and storage organization.  
Not verified: live spreadsheet contents, Drive hierarchy/permissions, deployed Apps Script version/access, GitHub repository/remotes/Pages workflow, actual records/resources, runtime behavior in a browser, and service quotas/account-specific settings. `git` was unavailable; no tests were run.  
No live services were accessed and no operational data was changed.

## Source function and interface inventory

**Frontend (`index.html`)** embeds: `toast`, `esc`, `uid`, `connected`, `setConnection`, `apiUrl`, `jsonp`, `post`, `loadAll`, `dateText`, `iconFor`, `statusClass`, `renderAll`, `renderStats`, `renderRecent`, `renderOverview`, `renderRecords`, `renderCategoryOptions`, `renderUploadOptions`, `renderEvidence`, `renderActivity`, `showView`, `openRecordModal`, `closeModal`, `openDetail`, `saveRecord`, `openUpload`, `uploadFile`, `generateReport`, `downloadReport`, `saveReportToDrive`, `saveSettings`, `disconnect`, and `handleDeepLink_`, plus inline event handlers. No third-party script, stylesheet, framework, or library import was identified. All styling is embedded. The global search submits only on Enter and applies its query to Knowledge; category filtering is only on Knowledge.

**Backend (`Code.gs`)** defines: `doGet`, `doPost`, `jsonResponse`, `outputResponse`, `parsePostBody`, `errorMessage`, `nowIso`, `toIso`, `parseTags`, `saveRequestStatus`, `handleStatus`, `getSpreadsheet`, `getOrCreateSheet`, `ensureHeaders`, `getHeaders`, `getRecordsSheet`, `getEvidenceSheet`, `getActivitySheet`, `hv`, `setv`, `appendObjectRow`, `updateObjectRow`, `logActivity`, `handleBootstrap`, `readRecords`, `readEvidence`, `readActivity`, `getRootFolder`, `getOrCreateChild`, `safeFolderName`, `getRecordFolder`, `getOrCreateEvidenceFolder`, `getOrCreateReportsFolder_`, `findRecordRow`, `sanitizeRecordId`, `isValidRecordId`, `generateRecordId`, `getRecordTitle`, `detectArabic`, `buildDashboardRecordUrl_`, `appendTextSection`, `highlightCodeText`, `buildRecordDocument`, `createOrUpdateRecordDocument`, `handleSaveRecord`, `handleUploadEvidence`, `handleSafeLink`, `handleReconcile`, `handleSaveReportToDrive`, `initializeShamikhLabs`, `authorizeGoogleDocs`, and `retryRecordDocumentByTitle`.

**Request/response contract observed:** GET parameters carry `action`, optional JSONP `callback`, and for status a `requestId`. POST accepts JSON or form field `payload`; mutation payloads contain `action`, `requestId`, and action fields (`record`, `file`, `recordId`, `description`, or `html`/`title`). The hidden iframe response acknowledges acceptance, while clients poll GET status. Successful status wraps the action result; failed status returns an error string. Record save writes metadata first and then creates/updates a Google Doc; Docs failure returns a partial failure but retains the Sheet row. Upload accepts base64 and optionally links a valid existing record. Report save accepts caller-provided HTML. There is no endpoint for domain CRUD, record/resource list pagination, delete/trash, backup, restore, templates, relationships, Markdown, or authentication visible in this source.

## Corrections to capability boundaries

The backend is not wholly read-only on GET: bootstrap ensures spreadsheet tabs and headers, and can create a spreadsheet when its stored ID cannot be opened. The external state was not touched in this audit. Existing evidence uploads are not private by default: the backend attempts `ANYONE_WITH_LINK` viewer sharing and reports whether that call succeeded. This behavior should be treated as a high priority security decision before future use with sensitive content. The frontend settings warning reflects general endpoint access, while actual execution identity and deployment mode remain externally unverified.
