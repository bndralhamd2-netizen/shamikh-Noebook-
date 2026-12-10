# Known limitations

- The project is not deployed. The existing Apps Script deployment may still run old open-access code; the local frontend no longer uses a default endpoint.
- Google authentication depends on Apps Script running as the accessing user and returning the active user's email. There is no custom password/session or app-level logout.
- The owner must set Script Properties, update the Apps Script source/deployment, keep a private root Drive folder, and enter the new `/exec` URL.
- No Apps Script V8 parser/test tool or browser automation was available. Only static structural checks ran.
- No live Google service, migration, permission revocation, backup, restore, or deployment was verified.
- Bootstrap displays at most 500 records/evidence items and 200 activity entries. Resource UI shows at most 500 active resources. Search has pagination but indexes metadata only.
- Domain counts in cards reflect the bootstrap-loaded records, not a complete per-domain aggregate.
- Backup size is capped at 35 MiB, targets the primary Drive only, and includes files referenced in Sheets rather than every Drive file. Secondary Drive OAuth, local ZIP delivery, and apply-restore are not implemented.
- Template schema and dynamic record fields work in source but template edit/archive management and complete section ordering/optional section design are unfinished.
- Resource relationships are one record per resource; shared-resource protection and many-to-many linking are not finished.
- Trash restore is available. Permanent deletion and deletion impact previews are intentionally not implemented.
- Activity events and operation status monitoring are incomplete. Apps Script writes use a single global lock; long Drive operations can delay other requests.
- The upload size/MIME controls do not inspect file content. No uploaded file is executed by the app; Drive previews and inherited permissions still need live review.
- Generated README updates preserve content outside markers and stop if markers are malformed. Existing README files without markers require manual review.
- Reports still use legacy UI data and do not yet cover the complete library, domain, resources, backup, and activity variants.

