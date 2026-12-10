# Database schema

Existing sheets and columns are retained. `ensureHeaders` appends missing headers; no legacy sheet is renamed or deleted by the new migration function.

| Sheet | Key fields | Purpose |
|---|---|---|
| `Records` | `record_id`, `title`, `domain_id`, `template_id`, `keywords`, `content_json`, `record_folder_id`, `markdown_file_id`, legacy fields | Canonical record metadata and compatibility fields. IDs remain stable. |
| `Evidence` | `evidence_id`, `record_id`, `file_id`, `file_url`, `sha256`, legacy aliases | Existing evidence metadata and backward compatibility. |
| `Activity` | `activity_id`, `action`, `record_id`, `created_at`, legacy aliases | Existing and selected new audit events. |
| `SL_Domains` | `domain_id`, `name`, `description`, `status`, `created_at`, `updated_at`, Drive folder and README IDs | Dynamic domains; display name may change while ID stays fixed. |
| `SL_Templates` | `template_id`, `name`, `description`, `record_type`, `schema_json`, `status`, timestamps | JSON schema with ordered fields, type, required flag, and optional choices. |
| `SL_Relationships` | `relationship_id`, source/target record IDs, type, directional, timestamp, status | User-created typed relationships. |
| `SL_Resources` | `resource_id`, record ID, Drive file ID, filenames, MIME/extension, size, category, description, checksum, domain, status | Resource metadata separate from file extension and existing Evidence aliases. |
| `SL_SearchIndex` | entity type/ID, title, summary, tags, keywords, updated/status, domain ID | Searchable metadata index, rebuilt by `initializeShamikhLabs`. |
| `SL_Trash` | trash ID, entity type/ID, original location, JSON snapshot, deletion date, status | Soft-delete history and restore information. |
| `SL_Operations` | operation ID, action, entity, status, error, timestamps | Reserved for expanded operation monitoring; current cache status is still used by POST polling. |

### Invariants and gaps

- Domain, template, relationship, and resource IDs use UUID-derived stable identifiers.
- Legacy records lacking `domain_id` are mapped by their legacy category/name during migration; ambiguous mappings should be reviewed before running it.
- Resource associations currently support one record ID in the resource row. A normalized many-to-many resource relation table is still needed before shared resources are supported.
- Trash snapshots store the source row and original location. Relationships are left in place during soft deletion, so they survive restoration, but the snapshot does not yet contain a full relationship graph.
- Search index entries are generated metadata, not authoritative. Sheets remain authoritative.

