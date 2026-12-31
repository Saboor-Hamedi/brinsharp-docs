# Security Specification — Lumina Documentation (Firestore)

## 1. Data Invariants
1. **Default Deny**: All unmatched paths deny read and write access.
2. **PII Isolation**: `/users/{userId}` contains `email` and is readable (`get`) only by `isOwner(userId)` or `isAdmin()`. Listing `/users` is strictly restricted to `isAdmin()`.
3. **No Self-Assigned Roles**: On `/users/{userId}` create, `accessRole` MUST be `'member'`, `uid == request.auth.uid`, and `email == request.auth.token.email`. Non-admins cannot mutate `accessRole`, `role`, `uid`, `email`, or `createdAt`.
4. **Published-Only Public Reads**: Guests and non-admin members can read/list `/docPosts/{postId}` ONLY when `resource.data.status == 'published'`.
5. **Admin-Only CMS & History**: Only verified admins (`saboorhamedi49@gmail.com` with `email_verified == true` OR `/admins/{uid}` marker) can create, update, or delete `/docPosts`, `/docCategories`, `/siteConfig`, `/docPosts/{postId}/revisions`, `/admins`, or read/write `/auditEvents`.
6. **Temporal Integrity**: `createdAt`, `updatedAt`, `lastLoginAt`, `savedAt`, and `timestamp` MUST equal `request.time` on write and remain immutable where declared.
7. **ID & Size Hardening**: Every document ID matches `^[a-zA-Z0-9_\-]+$` and `<= 128` chars; every string and array enforces explicit upper bounds matching `firebase-blueprint.json`.
8. **Feedback Integrity**: `/docFeedback/{postId}` accepts increments of `+1` on either `helpful` or `notHelpful` (never decrements or arbitrary jumps) and requires the referenced `/docPosts/{postId}` to exist with `status == 'published'`.
9. **Dislike Suggestions Privacy**: `/feedbackSuggestions/{suggestionId}` accepts `create` only from verified users (`authorUid == request.auth.uid`, `status == 'open'`, `suggestion` 3–1000 chars) on published docs. Listing, status triage (`open`/`resolved`/`dismissed`), and deletion are strictly restricted to admins.

## 2. Adversarial "Dirty Dozen" Payloads (All MUST Return `PERMISSION_DENIED`)
1. **Self-Admin Escalation**: `POST /users/{uid}` with `{ accessRole: "admin", ... }`
2. **Shadow Field Injection**: `PATCH /users/{uid}` with `{ name: "Alice", isVerified: true }`
3. **PII Cross-Read**: `GET /users/{otherUid}` as a non-admin authenticated user
4. **PII List Scrape**: `LIST /users` as a non-admin authenticated user
5. **Email Spoofing**: Claiming admin email `saboorhamedi49@gmail.com` with `email_verified: false`
6. **Draft Post Leak**: `GET /docPosts/{draftId}` or unfiltered `LIST /docPosts` as guest/member
7. **Unauthorized Post Write**: `POST /docPosts/{id}` as non-admin verified member
8. **ID Poisoning**: `POST /docPosts/{1.5KB_junk_string}` or ID containing spaces/dots
9. **Value Poisoning**: `PATCH /docPosts/{id}` setting `title: 12345` or 500KB `content`
10. **Timestamp Tampering**: `POST /docPosts/{id}` with forged `createdAt` in the past
11. **Feedback Inflation**: `PATCH /docFeedback/{postId}` jumping `helpful` by `+999` or on a draft post
12. **Audit Log Tampering**: `GET /auditEvents` or `DELETE /auditEvents/{id}` as non-admin user
