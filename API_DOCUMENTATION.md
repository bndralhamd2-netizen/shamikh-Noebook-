# API documentation

All protected routes require a signed-in caller whose email matches Script Property `AUTHORIZED_EMAIL`. The Apps Script deployment must execute as the accessing user. The `auth` action is the only public identity/configuration check and returns no workspace data.

## GET actions

| Action | Parameters | Response |
|---|---|---|
| `auth` | optional JSONP callback | `authenticated`, caller email, provider, configuration/error message. |
| `bootstrap` | callback | Latest 500 records, 500 evidence rows, 200 activity rows, domains, templates, actual workspace counts, timestamp. |
| `search` | `q`, `type`, `domainId`, `page`, `pageSize`, callback | Matching index results; page size capped at 100; includes entity URL where available. |
| `resources` | callback | Latest 500 active resource rows with metadata and private Drive URL. |
| `trash` | callback | Items with `status=trashed`. |
| `categories` | callback | Legacy-compatible active `categories` string array and full `domains` objects. |
| `status` | `requestId`, callback | Cached POST state. An unknown/expired request currently returns `processing`; client timeout is the final fallback. |
| `ping` | callback | Authorized backend timestamp. |

## POST actions

POST accepts JSON or URL-encoded form field `payload` containing JSON. It returns an acceptance response; clients poll `status` with the returned `requestId`.

| Action | Payload | Behavior |
|---|---|---|
| `saveRecord` | `{record:{...}}` | Additive Sheet write, stable ID, optional template validation, Google Doc compatibility update, Markdown and index refresh. Docs/Drive errors may yield partial save state. |
| `saveDomain`, `archiveDomain`, `restoreDomain` | `{domain:{...}}` or `{id}` | Stable ID domain create/edit/status and README/index updates. |
| `saveTemplate` | `{template:{name,description,schema,status?,id?}}` | Validates field types and saves template metadata. |
| `saveRelationship` | `{relationship:{sourceRecordId,targetRecordId,type,directional}}` | Creates a user-requested relation between existing records. |
| `uploadEvidence` | `{file:{name,mimeType,base64},recordId?,description?,category?}` | Legacy single upload; max 5 MiB, private destination check, SHA-256 duplicate detection. |
| `uploadResources` | `{files:[...],recordId?,description?,category?}` | Up to 10 files, each max 5 MiB; supports partial results. |
| `updateResource` | `{resource:{id,displayName,description,category,status?}}` | Updates metadata without renaming the Drive file. |
| `deleteToTrash` | `{entityType,id}` | Soft-deletes record/resource or archives domain/template and saves a snapshot. |
| `restoreFromTrash` | `{trashId}` | Restores supported entity metadata, preserving original IDs. |
| `backup` | `{}` | Creates a primary Drive ZIP up to the code’s 35 MiB safety cap. |
| `validateBackup` | `{fileId}` | Verifies manifest and checksums; does not apply changes. |
| `saveReport` | `{html,title}` | Legacy HTML report storage in private Reports folder. |
| `reconcile`, `safe_link`, `ping` | see legacy backend fields | Backward-compatible evidence repair and ping operations. |

The POST handler serializes actions with a script-wide lock and caches operation status for six hours. This is simple for a one-user workspace, but long uploads/backups can block concurrent writes. Request/response status behavior must be tested against the deployed Apps Script runtime before production use.

