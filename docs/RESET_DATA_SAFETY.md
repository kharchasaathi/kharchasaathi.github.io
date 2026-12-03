# KharchaSaathi Reset Data Safety

## Scope

This note describes the Business Data Reset and the separate Customer Khata reset as implemented in the application.

## Business Data Reset

The Business Data Reset clears the live business snapshots (categories, stock, sales, services, expenses, collections, wanting and withdrawal data), the live Daily Ledger collection, and its local in-memory view. It keeps authentication, Business Profile/account settings, `creditBookEntries`, and `ledgerPostings`.

Before deleting any live Daily Ledger documents, the reset now:

1. Pauses cloud saves and waits for pending writes to finish.
2. Copies every document from `users/{uid}/ledger` into `users/{uid}/resetArchives/{archiveId}/ledger/{sourceDocumentId}`.
3. Reads the archive back from the Firestore server and checks the copied document count.
4. Marks the archive header `status: verified`.
5. Only then deletes the live ledger documents and verifies the live collection is empty.
6. Resets business snapshots and verifies them from the server before reporting success.

If the archive copy or verification fails, the reset stops before deleting the live ledger. If a later reset step fails, the verified archive remains available under the user's own Firestore namespace.

## Customer Khata and credit accounting

- The main Business Reset does not clear `creditBookEntries`.
- It blocks while any customer has an outstanding balance.
- Customer Khata reset is a separate destructive action, requires a JSON backup and the exact confirmation phrase, and blocks while balances remain outstanding.
- `ledgerPostings` are not deleted by either reset path. These are idempotency receipts used to prevent duplicate credit-payment accounting posts.
- A verified Daily Ledger archive retains the old ledger-side figures even though the live ledger is reset.

## Storage estimate

The Reset Center's account storage estimate includes business data documents, live Daily Ledger documents, credit-payment posting receipts, reset archive headers, and archived Daily Ledger documents. It remains an estimate of document size; Firestore index storage and project-wide billing overhead are excluded.

## Important limitations

- The archive is a safety copy, not a one-click restore feature. A restore workflow must be designed and tested separately before it is offered to users.
- The archive is stored in the same Firebase project and user namespace, not an independent off-site backup. Firebase project loss or account deletion can affect both live data and the archive.
- The app-level storage estimate is not a Firebase billing meter.
- No production reset has been executed as part of this code change.
