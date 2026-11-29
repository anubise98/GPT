# Trash retention

The Worker's scheduled handler and the local server timer run cleanup directly.
Public page views do not start cleanup. Restore eligibility expires at the
stored deadline regardless of when physical cleanup runs.

Before deploying this change, configure the hourly job to use either the
Worker's scheduled handler or the authenticated HTTP endpoint below. The
existing Sites service-access header alone does not authorize this endpoint.

For an external scheduler, generate a random token of at least 32 bytes and
configure it as `FORMWORK_MAINTENANCE_TOKEN` in both the server and the
scheduler's secret stores. Send it in the `Authorization: Bearer` header
only to the Site's HTTPS origin for `POST /api/maintenance`. An unset token
disables this authentication method. Keep the token out of prompts, Git and logs.
Success returns a JSON object with the number of expired entries purged.

An authenticated store admin may also POST from the same origin using their
normal session. Guests and viewers cannot start cleanup.
