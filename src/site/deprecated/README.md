# Deprecated

Code that is put away, not deleted: the owner expects to bring it back, but not soon (DECISIONS N108).

- `school/`: School, classes and their pages. Off behind `schoolIsOn` since N87. The demo schools, teachers and
  the student store stay in `src/site/student/`, because the Library, Community and Welcome read them.
- `canvas/`: the drawing space and Connect an AI. Nothing outside it uses it.

Rules: live code may import from here only behind `schoolIsOn` or another switch that is off. Nothing new is added
here except code being put away. When a part comes back it moves out again, with a blueprint.
