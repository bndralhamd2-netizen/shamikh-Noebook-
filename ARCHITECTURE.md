# Architecture

## Current build

GitHub Pages serves the static UI (`index.html`, `phase2-ui.js`, `phase2-ui.css`). The UI calls the Apps Script web app with JSONP for reads and form/iframe POST plus status polling for writes. Apps Script checks `Session.getActiveUser().getEmail()` against Script Property `AUTHORIZED_EMAIL`. An unavailable identity or missing/mismatched allowlist fails closed. Sheets remain the metadata authority; Drive stores binary files, legacy Docs, and generated Markdown. There is no separate database or runtime dependency.

Google documents that Apps Script web apps can run as the deploying user or the accessing user, and that the active email may be blank in the deploying-user mode. The current code therefore requires the accessing-user mode and cannot independently configure the live deployment. See [Apps Script web apps](https://developers.google.com/apps-script/guides/web) and [Session](https://developers.google.com/apps-script/reference/base/session).

## Data flow

1. UI calls `auth`, then `bootstrap` or a paginated `search` query.
2. Protected Apps Script handlers verify the caller on every request.
3. Records and new metadata are written to the existing spreadsheet using additive columns and namespaced tabs.
4. Drive folders use stable domain and record IDs. Existing record Docs are updated in place; generated Markdown is stored in the record folder.
5. `SL_SearchIndex` holds normalized metadata so search does not scan Drive.
6. Operation and activity state is returned to the UI; the UI must show partial failures and avoid blind retries.

## Additive tables

`SL_Domains`, `SL_Templates`, `SL_Relationships`, `SL_Resources`, `SL_SearchIndex`, `SL_Trash`, and `SL_Operations` are introduced alongside the legacy `Records`, `Evidence`, and `Activity` sheets. New record fields are appended to `Records`. The current backend keeps legacy `category`, `domain`, Docs IDs, and file IDs for compatibility.

## Drive layout

`SHAMIKH LABS/Domains/{domain_id}/{record_id}/README.md` is the target record layout. Domain folders are keyed by stable IDs, and record folders sit directly below them. Resource folders remain lazy: files are stored in the associated record folder, while unlinked resources use the evidence folder. Root and domain README files use generated-section markers and are refused when existing content lacks valid markers.

## Constraints

The UI still uses one legacy HTML page and the established Apps Script transport. Google Apps Script has per-account quotas and runtime limits; Google currently documents a six-minute execution limit and says quotas can change. Large ZIP backups and many file operations should be batched. Full-text search, OCR, background jobs, and large-library performance have not been implemented or measured. See [Apps Script quotas](https://developers.google.com/apps-script/guides/services/quotas).

