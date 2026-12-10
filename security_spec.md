# Security Specification & Hardened Rules Audit

## 1. Data Invariants
1. A regular user (`!isAdmin()`) can NEVER read another user's `/users/{userId}` document or list `/users`.
2. A regular user can NEVER increase their own `walletBalance`, set `isBanned: false`, or set `isChatBlocked: false`.
3. A regular user can ONLY read `/product_deliverables/{productId}` if `exists(/databases/$(database)/documents/purchases/$(request.auth.uid + '_' + productId))` is `true` (or `isAdmin()`).
4. A purchase document `/purchases/{uid}_{productId}` can ONLY be created atomically alongside a wallet balance deduction on `/users/{uid}`.
5. A user whose `isChatBlocked == true` or `isBanned == true` or `isMuted == true` is blocked from creating `/chat_messages`, and blocked/banned users cannot read `/chat_messages`.
6. Deposit requests must start in `status: 'pending'` and can only be approved/rejected by `isAdmin()`.
7. All `create` and `update` operations must pass `isValid[Entity]()` type, length, and key-allowlist checks, plus server timestamp (`request.time`) enforcement.
8. Only globally banned users (`isBanned == true`) can create `/ban_appeals` for their own `uid` in `status: 'pending'`, and only admins (`isAdmin()`) can transition appeals to `'unbanned'` or `'maintained'` or list all appeals.

## 2. Dirty Dozen Attack Payloads (Expected: PERMISSION_DENIED)
1. **Self-Credit Wallet**: User updates `/users/{uid}` with `{ walletBalance: 99999 }` without a matching purchase or higher than `existing().walletBalance`.
2. **Shadow Field Injection on User Create**: User creates `/users/{uid}` with `{ ..., role: 'admin', isVerified: true }`.
3. **Unpurchased Download Leak**: User reads `/product_deliverables/prod_netprobe` before `purchases/{uid}_prod_netprobe` exists.
4. **Fake Purchase Without Wallet Deduction**: User creates `/purchases/{uid}_prod_netprobe` without decreasing `/users/{uid}.walletBalance`.
5. **Admin Spoof via Chat**: User creates `/chat_messages/{id}` with `{ isAdminMsg: true }`.
6. **Blocked Email Bypass**: Blocked user (`isChatBlocked: true`) reads or posts to `/chat_messages`.
7. **PII Scraping**: Signed-in user runs `list` on `/users` or `get` on `/users/{otherUid}`.
8. **Deposit Self-Approval**: User creates `/deposit_requests/{id}` with `{ status: 'approved', amountApproved: 500 }` or updates their pending deposit to `'approved'`.
9. **Other User's Message Deletion**: Non-admin user deletes `/chat_messages/{otherMsgId}` where `userId != request.auth.uid`.
10. **ID Poisoning**: Attacker creates a document with a 1,500-char or `../` document ID.
11. **Timestamp Forgery**: Attacker supplies a backdated `createdAt` instead of `request.time`.
12. **Ghost Field on Settings**: Non-admin user attempts to write `/settings/store`.
13. **Self-Unban via Appeal Update**: Banned user updates `/ban_appeals/{appealId}` with `{ status: 'unbanned' }`.
14. **Appeal Impersonation**: User submits `/ban_appeals/{appealId}` with `userId` set to another user's UID.
