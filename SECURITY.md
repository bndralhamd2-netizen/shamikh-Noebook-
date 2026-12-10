# Security

## Authentication and authorization

The backend now checks `Session.getActiveUser().getEmail()` on protected GET and POST operations and compares it to Script Property `AUTHORIZED_EMAIL`. Missing property, blank caller identity, or a mismatch denies access. The owner sets the allowlist by running `configureAuthorizedUser(email)` in the Apps Script editor. This is not a custom password login: Google handles sign-in and OAuth; the app has no stored password, password hash, app cookie, inactivity timer, or separate logout.

The web app must execute as the accessing user. Google documents that the active email can be unavailable when a web app executes as the developer. The source therefore fails closed in that mode. The current deployment settings were not inspected or changed. See the official [web app deployment guidance](https://developers.google.com/apps-script/guides/web) and [Session API](https://developers.google.com/apps-script/reference/base/session).

## Drive privacy

- No frontend endpoint is hard-coded. A new `/exec` URL must be entered after publishing the secured backend.
- New uploads are rejected unless the destination folder reports private effective sharing. The file is explicitly set private; if that fails, cleanup is attempted and the operation fails.
- Executable extensions and executable MIME values are rejected. Unknown extensions may be stored as inert files. MIME values are supplied by the browser and are not content inspection.
- The old `ANYONE_WITH_LINK` call has been removed from new upload code.
- Existing Drive files are not changed automatically. `auditAndSecureLegacySharing` exists for an owner-run review, but it was not executed. Parent/shared-drive permissions, legacy Docs, and unindexed files require a live Drive audit.
- A private child folder cannot make content private if inherited access remains broader. The backend checks folder access and stops writes when the folder is not private.

## Remaining controls and risks

- The currently deployed endpoint may still be open until the Apps Script owner updates and redeploys it. Local code changes do not revoke the old deployment.
- JSONP remains the read transport and is less robust than an authenticated same-origin API. Do not pass secrets in query strings. The current identity gate is based on the Google session, not a bearer token.
- The UI still renders legacy record content with escaped HTML, but a complete context-sensitive review of every link and report path has not been performed.
- Apps Script’s script-wide lock is held across Drive/Docs work. This limits concurrency and can cause timeouts.
- No rate limiting for login attempts is applicable to the delegated Google login approach; account security and Google authorization policies apply. API abuse/rate limiting beyond Apps Script access settings is not implemented.

