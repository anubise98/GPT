# Dashboard insights

The admin dashboard includes contact clicks, explicit category selections and image opens, referral groups, and device groups for the last 7/30/90 Bangkok calendar days. Existing visitor totals remain independent.

D1 table shop_insights is created automatically with an atomic daily aggregate counter per kind/target. No migration of existing shop content or accounts is required. Keep the same AUTH_DB binding when adding a custom domain. Historical metrics cannot be reconstructed.

Contact clicks do not prove a conversation or sale. Categories count once per page load when explicitly selected, not on scroll or automatic initial selection. Image opens count each opening; rankings resolve current catalog labels and mark deleted content. Only catalog section images are counted. No raw referrer URL, user-agent, email or phone number is stored in these counters. The existing rate limiter stores hashed IP keys separately.

Source/device measurements are approximate page loads, deduplicated per IP for 30 minutes; shared networks may be undercounted. Missing or same-site referrers are grouped as direct/unknown; social includes Facebook/Instagram. No cross-session identifiers or marketing cookies are added. Automated or spoofed events cannot be eliminated by this simple counter. Admin pages do not emit events.

POST /api/insights requires a same-origin header, bounded payload, allowed targets and rate limiting. GET /api/analytics remains admin-only. Tracking failure never blocks storefront interactions. The analytics table needs the existing Cloudflare D1 connection; without it the dashboard shows an unavailable message.

Validation: node --test; node build.mjs; node --check dist/server/index.js. Tests cover SQLite aggregation/date ranges, source classification, endpoint restrictions and dashboard range/tab rendering. Browser visual QA and production verification remain deployment checks.
