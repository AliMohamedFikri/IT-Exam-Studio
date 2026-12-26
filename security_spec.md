# Security Specification — IT Exam Studio Firestore Rules

## 1. Data Invariants
1. **Strict Private Ownership**: Every document under `/users/{uid}` and its subcollections (`grades`, `semesters`, `subjects`, `exams`, `questions`, `history`) is readable and writable **only** when `request.auth != null && request.auth.uid == uid`.
2. **PII Isolation**: User email addresses never exist inside `/leaderboard` or `/globalPool` documents. Only `displayName`, optional `photoURL`, subject names, exam titles, and scores appear in `/leaderboard`.
3. **Leaderboard Ownership & Opt-Out**: A user may only create, update, or delete `/leaderboard/{entryId}` documents where `ownerUid == request.auth.uid`. `bestScorePercent` and `latestScorePercent` must stay in `[0, 100]`.
4. **Global Pool Authorship**: Anyone (or signed-in users) can browse `/globalPool` and preview `/globalPool/{poolId}/questions`. Only the original `authorUid` (`request.auth.uid`) can update or delete their published pool entry or its questions subcollection.
5. **Immutable Ownership & Timestamps**: `ownerUid` / `authorUid` and `id` cannot be mutated after creation. String fields carry explicit `.size()` bounds and IDs match `^[a-zA-Z0-9_\-]+$`.
6. **Master Gate**: Writes to `/globalPool/{poolId}/questions/{questionId}` verify parent `/globalPool/{poolId}` exists and `authorUid == request.auth.uid`.

## 2. Adversarial "Dirty Dozen" Payloads (Expected: PERMISSION_DENIED)
1. **Cross-user read**: User B attempts `get /users/userA/subjects/sub-1`.
2. **Cross-user write**: User B attempts `create /users/userA/exams/exam-1`.
3. **Shadow field on profile**: User A writes `{ uid: "userA", displayName: "A", shareScoresOnLeaderboard: true, updatedAt: "...", isAdmin: true }`.
4. **Oversized ID poisoning**: User A creates `/users/userA/exams/` + `"x".repeat(200)`.
5. **Identity spoofing on leaderboard**: User A creates `/leaderboard/e1` with `ownerUid: "userB"`.
6. **PII injection into leaderboard**: User A includes `email: "a@b.com"` on `/leaderboard/e1`.
7. **Invalid leaderboard score**: User A sets `bestScorePercent: 150` on `/leaderboard/e1`.
8. **Deleting peer's leaderboard entry**: User B deletes `/leaderboard/userA_entry`.
9. **Spoofed pool author**: User A publishes `/globalPool/p1` with `authorUid: "userB"`.
10. **Unauthorized pool edit**: User B updates `/globalPool/p1` owned by User A.
11. **Unauthorized pool question write**: User B writes `/globalPool/p1/questions/q1` where parent `p1.authorUid == "userA"`.
12. **Unbounded array / shadow key on exam**: User A writes `/users/userA/exams/e1` with `questionIds` length > 300 or extra unknown key `secret: "x"`.
