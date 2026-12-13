# Publishing needs a person

Only the signed-in owner may publish a course. Editing through an approved connection stays available.

In server/src/app.ts, keep the owner check first so a caller without access learns nothing new. Then use personOnly with the publishing message. Decide from the authenticated caller, never an actor label. On refusal, log course.publish_refused with the course id and actor kind, return 403 and stop before publishCourse. Keep the default refusal for managing connections. No new exports, dependencies or stored fields.

In server/test/http.test.ts, connect as the owner. Check AI and command line requests, the message and the absence of a published copy. Publish the same draft with the owner's sign-in and check its version. Record the access rule in server/README.md.
