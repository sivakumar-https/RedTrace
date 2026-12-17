# RedTrace Security Specification (Payload-First TDD)

## 1. Data Invariants
1. **Strict Ownership**: Every document in `/users/{userId}` and its subcollections (`topicProgress`, `studyLogs`, `dailyLeads`, `studyAnalyses`, `savedSnippets`) belongs exclusively to `request.auth.uid == userId`. Cross-user reads, lists, writes, and deletes are prohibited.
2. **Email Verification Gate**: All mutating operations (`create`, `update`, `delete`) require `request.auth.token.email_verified == true`.
3. **Master Gate**: Subcollection documents cannot be created or updated unless the parent `/users/{userId}` profile document exists.
4. **Immutable Ownership & Creation Time**: `userId` and `createdAt` can never be mutated after creation.
5. **Server Timestamp Integrity**: `createdAt` on create and `updatedAt` on update must equal `request.time`.
6. **Zero Shadow Fields & Bounded Payloads**: Every entity enforces `hasAll` + `hasOnly` on creation, `affectedKeys().hasOnly(...)` on update actions, strict regex IDs (`^[a-zA-Z0-9_\-]+$`), and `.size()` caps on all strings and lists.

## 2. The "Dirty Dozen" Adversarial Payloads
1. **Shadow Field Injection**: Creating a `UserProfile` with extra field `isAdmin: true` -> MUST be denied by `hasOnly`.
2. **Identity Spoofing**: Creating a `StudyLog` under `/users/victimUid/studyLogs/log1` while authenticated as `attackerUid` -> MUST be denied by `isOwner(userId)`.
3. **Body UID Mismatch**: Creating a `StudyLog` under `/users/attackerUid/studyLogs/log1` with `userId: "victimUid"` -> MUST be denied by `data.userId == userId`.
4. **Unverified Email Spoof**: Mutating `topicProgress` with `email_verified: false` -> MUST be denied by `isVerifiedUser()`.
5. **Client Timestamp Forgery**: Creating `StudyLog` with `createdAt` set to a past client timestamp instead of `request.time` -> MUST be denied by `incoming().createdAt == request.time`.
6. **Immutable Field Tampering**: Updating `topicProgress` while modifying `createdAt` or `topicId` -> MUST be denied by immutability checks and `affectedKeys().hasOnly(...)`.
7. **Orphaned Subcollection Write**: Creating `studyLogs` before `/users/{userId}` exists -> MUST be denied by `parentUserExists(userId)`.
8. **Resource Poisoning (Oversized ID)**: Creating `topicProgress` with a 1,500-char `topicId` -> MUST be denied by `isValidId()`.
9. **Array Flooding**: Updating `topicProgress.completedLabs` with 500 elements -> MUST be denied by `completedLabs.size() <= 30`.
10. **Type Poisoning**: Updating `studyAnalyses.quizScore` to `"100"` (string) or `-50` -> MUST be denied by `is int && >= 0 && <= 100`.
11. **Terminal State Bypass**: Re-opening or modifying `quiz` array after `quizCompleted` is already `true` -> MUST be denied by `existing().quizCompleted == false` gate on quiz submission.
12. **Unscoped List Scrape**: Querying `/users` collection or `/users/{otherUid}/studyLogs` -> MUST be denied by missing `list` on `/users` and `isOwner(userId) && resource.data.userId == request.auth.uid` on subcollections.
