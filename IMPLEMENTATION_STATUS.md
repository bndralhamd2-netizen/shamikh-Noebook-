# Implementation status

**Status: partial source implementation; not deployed or live-verified.** This is the local code state only. The existing Apps Script deployment, GitHub Pages site, spreadsheet, and Drive permissions were not accessible for verification.

## Implemented in source

- Backend Google account identity allowlist and fail-closed checks for protected GET and POST operations.
- Removed the hard-coded Apps Script endpoint from the frontend; a new endpoint must be entered in Settings. New config uses a versioned browser-storage key.
- Additive namespaced sheets and fields for domains, templates, relationships, resources, index, trash, and operations.
- Stable domain IDs, create/rename/description/archive/restore APIs, and private ID-based Drive folders.
- Record domain IDs, template IDs, keywords, and JSON content fields while retaining legacy columns and IDs.
- Template schema saving and server validation of required typed fields; dynamic fields are sent by the frontend.
- Backend metadata search with type/domain filters and page/pageSize limits; search results link to Drive entities where a URL exists.
- Relationship creation API and user-triggered record relationship entry.
- Multi-file upload UI (maximum 10, 5 MiB each, 20 MiB batch), resource metadata editing, soft deletion, and restoration.
- Private-folder checks before writes, private-by-default uploads, executable-type rejection, and cleanup attempt when private sharing cannot be set.
- Generated root/domain/record Markdown with protected generated markers; legacy Docs are kept and updated in place.
- Trash records and restore path for records, domains, templates, and resources; no permanent-purge UI/API is exposed.
- Primary Drive backup ZIP with metadata, indexed file bytes, manifest and SHA-256 checks; validation only, no applying a restore.
- Mobile bottom navigation and additional desktop navigation.
- Manual, cursor-based legacy record migration that creates a backup before changing rows and moves indexed Docs/evidence while preserving Drive IDs.

## Partial or blocked

- Authentication delegates to Google identity plus a server-side allowlist. There is no custom password, app session, inactivity timer, or app logout; Google sign-in and session behavior depend on deployment settings.
- Domain and record UI statistics use live backend totals for the dashboard, but per-domain cards only count records in the most recent 500-record bootstrap response.
- Search index must be initialized/rebuilt from the Apps Script editor. Search covers metadata only; no Markdown/PDF/Word full text or OCR.
- Templates can be created and used for dynamic record fields, but template editing/archive UX and field reordering controls are limited.
- Relationships can be created manually and appear in generated Markdown; a complete relationship browser and all impact summaries are not finished.
- Resource listing/metadata edit/Trash works for the latest 500 active resources; no complete pagination or shared-resource many-to-many association model is implemented.
- Trash can restore; permanent deletion is not implemented. Domain/record impact preview and relationship snapshot UX are incomplete.
- Backup is primary Drive only, bounded at 35 MiB. Local ZIP and secondary Drive OAuth are not implemented. Restore archive validation exists, but applying a restore with conflict review is not implemented.
- Activity logs cover existing record/evidence/report actions plus selected domain/template/relationship/Trash actions; login/logout and a full operation state dashboard are incomplete.
- Existing public Drive permissions are not automatically changed by this code. `auditAndSecureLegacySharing` is provided but was not run. Effective permissions inherited from shared folders must be reviewed.
- Report generation remains based on the legacy UI subset and does not yet provide every requested report type.

## Not verified

No Apps Script deployment, Google service, GitHub Pages workflow, browser interaction, screenshot capture, integration test, or migration was run. The current deployment remains unchanged and may still serve the prior open-access code until the owner updates it.

