# Migration guide

## Before running migration

1. Review the Phase 1 audit and the current existing workbook/Drive ownership.
2. Confirm the root Drive folder is private. New writes and migration stop if effective folder access is broader.
3. Set `SPREADSHEET_ID` and the existing private root folder ID in Script Properties. Set the authorized Google email and deploy as the accessing user before using protected endpoints.
4. Run `initializeShamikhLabs` once. It adds namespaced tabs/columns and indexes; it does not move legacy records or files.
5. Run `migrateLegacyRecords` from the Apps Script editor in repeated batches. The first call creates a primary Drive backup before changing record rows. The cursor advances by 10 rows after a clean batch. A failed batch retains its cursor for retry.

## Effects of the current migration routine

- Existing record IDs remain; rows without an ID receive a new ID.
- Legacy category/domain text maps to existing initial domains by case-insensitive name. Unknown values produce a new stable domain record.
- A stable `domain_id` and record folder ID are stored; Google Docs are moved by Drive ID into `Domains/{domain_id}/{record_id}`. IDs and URLs are retained.
- Evidence files linked through the legacy Evidence rows are moved into the associated record folder and set private where Drive permits. Existing Evidence rows/IDs/file IDs are retained.
- Markdown README files and indexes are generated. README updates fail safely if markers are missing or malformed.
- No source row, legacy column, or original Google Doc is intentionally deleted.
- Migration reports are written under the root `Migration Reports` folder.

## Verification and recovery

- Compare source record counts, IDs, `document_id` values, Evidence IDs/file IDs, checksums, domain mappings, and generated folder IDs after migration.
- Resolve any returned row/file errors before rerunning. The routine is idempotent for already assigned IDs and same target folders.
- The pre-migration ZIP stores workbook values plus indexed Docs/resources/evidence/Markdown bytes and a SHA-256 manifest, subject to 35 MiB. It does not capture every unindexed Drive file or permissions; preserve an independent Google export for a complete recovery point.
- `validateBackup` checks the archive and reports conflicts only indirectly; it does not restore data. There is no automated apply/rollback function yet.
- `auditAndSecureLegacySharing` can alter permissions on evidence files; review the impact and run only as the authorized owner after confirming the desired sharing policy.

Live migration was not run in this workspace.

