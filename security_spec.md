# NEXMIND AI Security Specification

## 1. Data Invariants
- A `users/{userId}` document belongs strictly to `userId == request.auth.uid`; only an admin can read/list other users' profiles (PII isolation).
- Users can create their own profile ONLY with `role == 'user'`, `planTier == 'free'`, `creditsUsedToday == 0`, `creditsLimitDaily == 25`, `totalRequests == 0`.
- Users can never escalate their own `role`, `planTier`, or `creditsLimitDaily`.
- A `chats/{chatId}` document belongs strictly to `userId == request.auth.uid`. Messages under `chats/{chatId}/messages/{messageId}` check the parent chat ownership via `get()`.
- A `usageLogs/{logId}` entry is append-only by the authenticated owner (`userId == request.auth.uid`) and readable by the owner or an admin.
- A `subscriptionRequests/{requestId}` document is created by the owner with `status == 'pending'`. Only admins can transition `status` to `'approved'` or `'rejected'`; once terminal, non-admins cannot alter it.
- `admins/{userId}` is read-only for the authenticated user and writable only by existing admins. Bootstrapped admin matches verified `nexmindai713@gmail.com`.

## 2. Dirty Dozen Malicious Payloads Blocked by Rules
1. User creates `users/{uid}` with `role: "admin"` -> DENIED.
2. User creates `users/{uid}` with `planTier: "pro_yearly"` -> DENIED.
3. User updates own `users/{uid}` changing `creditsLimitDaily` from 25 to 999999 -> DENIED.
4. User injects shadow field `isVerified: true` into `users/{uid}` -> DENIED (`hasOnly`).
5. Non-owner reads `users/{otherUid}` (PII leak) -> DENIED.
6. Unverified email spoofing `nexmindai713@gmail.com` with `email_verified: false` -> DENIED.
7. User queries `chats` without filtering `userId == auth.uid` -> DENIED.
8. User writes `chats/{otherChatId}/messages/m1` -> DENIED (Master Gate `get()`).
9. User creates `chats/{id}` with 2KB invalid ID string -> DENIED (`isValidId`).
10. User sends `text` exceeding 16,000 chars in `messages` -> DENIED (size bound).
11. User creates `subscriptionRequests` with `status: "approved"` -> DENIED.
12. User alters `createdAt` or `userId` on update -> DENIED (immutable fields + `request.time`).
