# Retrying a Course Write

The caller can give a create, edit, undo or redo a requestId of one to 64 letters, digits, underscores or hyphens. A successful write reserves the id with the course or change in the same transaction. A failure leaves it free. Creates are unique per owner. Edits, undo and redo share one set of ids per course. A different writer or connection cannot collect the first caller's answer.

Keep the original result for requests with an id. Creation already records the first document in the log. Later writes keep their resulting document alongside the change, so a retry after another edit needs neither a replay through a newer checker nor a second write. Ordinary history reads leave these snapshots out. Check access before returning a result and look it up before checking the base version or finding a change to undo. Use the database's uniqueness and version checks as the final guard when two servers race.

Test simultaneous retries, a stale retry after a later change, create, move, undo and redo, invalid ids, a failed first attempt and different callers. Existing clients without an id keep their present behaviour.
