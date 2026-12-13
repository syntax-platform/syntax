# Work Out Questions Before Saving

A writer supplies the question. The server uses the same course maths as the paste reader before checking a new course or applying an edit. Trust an answer only when it belongs to an unchanged question already on the server. Keep track of earlier edits in a batch so a later change can omit the kind. Save the worked operations in the change log so other editors see the same pages.

On failure return 422 with the lesson, page and the maths explanation. Write neither a version nor a partial batch. Check both kinds through HTTP, including a stale answer, a failed change and undo.
