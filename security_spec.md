# Security Specification & Red-Team Audit Targets

## Data Invariants
1. A `/users/{userId}` document contains PII (`email`, `phone`, `address`) and may only be read (`get`) by the owning UID (`userId == request.auth.uid`) or a verified admin (`isAdmin()`). Only verified admins may `list` `/users` to view marketing subscribers.
2. Users cannot assign themselves admin roles or inject unallowed fields on `/users/{userId}`.
3. A `/orders/{orderId}` document must always belong to `request.auth.uid` on creation with initial `status == 'confirmed'` and server timestamps (`request.time`), and only admins can update `status`.
4. `/offers/{offerId}` campaigns can only be created, updated, or deleted by verified admins (`isAdmin()`), while `list` is restricted to `resource.data.active == true || isAdmin()`.
5. `/restockSubscriptions/{subId}` documents can only be created, read, or deleted by their owning UID (`userId == request.auth.uid`) or an admin.

## Dirty Dozen Attack Payloads (Must Return PERMISSION_DENIED)
1. **Unauthenticated read of `/users/uid1`**: Denied (`request.auth == null`).
2. **Cross-user `get` on `/users/victimUid` by `attackerUid`**: Denied (`isOwner` fails).
3. **Non-admin `list` query on `/users`**: Denied (`isAdmin()` fails).
4. **Shadow field injection (`isAdmin: true`) on `/users/attackerUid` create/update**: Denied (`hasOnly()` schema check fails).
5. **Immutable field tampering (`createdAt` or `uid` altered) on `/users/attackerUid` update**: Denied (`incoming().uid == existing().uid && incoming().createdAt == existing().createdAt`).
6. **Email spoofing (`email: 'alalkmy777@gmail.com'`, `email_verified: false`) attempting admin list**: Denied (`request.auth.token.email_verified == true` check fails).
7. **Self-assigning admin doc at `/admins/attackerUid`**: Denied (`/admins` write is `false`).
8. **Order creation with `userId: 'victimUid'` by `attackerUid`**: Denied (`incoming().userId == request.auth.uid` fails).
9. **Order creation skipping directly to `status: 'delivered'`**: Denied (`incoming().status == 'confirmed'` fails).
10. **Non-admin attempting to update `/orders/order1` status**: Denied (`isAdmin()` fails).
11. **Non-admin creating an offer in `/offers/offer1`**: Denied (`isAdmin()` fails).
12. **Resource poisoning with oversized `id` (>128 chars) or oversized `message` (>600 chars)**: Denied (`isValidId()` and `.size()` checks fail).
