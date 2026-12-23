# Running Syntax as an admin

The admin portal is at `/admin` on Syntax. To anyone who does not run Syntax, that page is not there: it says what any wrong address says. When the website cannot find out whether this account runs Syntax, it says the same.

It has the whole window to itself. **Leave** at the top left asks first, then goes back to the page you came from. Your account is at the top right, and beside it the search that finds any person or course (also Command or Control and K). A list stays beside what you open from it, and the up and down arrow keys go through it.

Your **Profile** has an **Admin** tab with the address your AI connects to and the way into the portal.

## Where it is

Everything about running Syntax is a system of its own, in the private repository `syntax-platform/syntax-admin`: the portal, the admin tools and skills, and the record. It runs as the service `syntax-admin` beside the course server on Railway and has no address on the internet. This repository only has the doorway to it (`server/src/admin.ts`, `src/site/admin/`).

An update to it reaches Beta and Stable at the same moment, and needs no Syntax release. With the service down, the portal says so and everything else on Syntax keeps working.

## Who can

- An **owner** is named in the course server's setting `SYNTAX_ADMIN_USER_IDS` on Railway: one or more Clerk user ids with commas between them. Nothing on the website, in the database or in an AI can make an owner.
- An **admin** is made by an owner, on that person's page in the portal. An admin can do everything but make admins and delete accounts.

Both keep an ordinary account and make courses like anyone.

With `CLERK_SECRET_KEY` set on `syntax-admin`, the portal shows people's names and emails from sign-in. Without it, it shows maker names and ids. An AI is never given an email.

## What an admin's AI can do

The admin MCP is a second MCP, at `https://api.syntax1.one/mcp/admin`. It has every course tool of the ordinary one, the tools that run Syntax, and skills that tell the AI how to do each job well. Your Profile and **Your AI** in the portal have the address to copy. Only an admin can agree to the connection, and the screen says what they are agreeing to.

| At once | After an admin agrees in the portal | Never |
| --- | --- | --- |
| Review, take down and put back courses | Ban for more than 7 days, or with no end | Make or remove admins |
| Ban for up to 7 days, lift a ban | Give or take the official check | Read emails or unpublished courses |
| Disconnect someone's AI apps | Delete an account (an owner agrees) | |
| Finish reports, write notes, undo | | |

One AI connection can make 30 changes an hour. What waits for an admin is in the portal's Inbox, for 3 days.

## The record

Every change, by hand or by an AI, is written down in the same step that makes it. If it cannot be written down, it does not happen. The database refuses to change or delete an entry. Undo is a new entry.

Deleting an account cannot be undone. Everything else can, until something newer replaces it.

## When something goes wrong

- **An admin's account is stolen:** an owner removes the admin on that person's page. Their admin AI connections stop at the same moment.
- **An owner's account is stolen:** take the id out of `SYNTAX_ADMIN_USER_IDS`. Railway restarts the server without it.
- **An update of the admin system is bad:** in Railway, open `syntax-admin` and roll back to the deploy before it.
- **The database change itself has to go:** `server/drizzle/down/0015_admin.sql` takes it back. It deletes every ban, so make a backup first.
