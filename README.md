<p align="center">
  <a href="https://syntax1.one/"><img alt="Syntax's Home: the S in front of a pixel planet and asteroids" src=".github/readme/home.webp" width="100%" /></a>
</p>

<h1 align="center">Syntax</h1>

<p align="center"><strong>Lessons you do, not lessons you read.</strong></p>

<p align="center">
  <a href="https://app.syntax1.one/">Open Syntax</a> ·
  <a href="#make-a-course-with-your-ai">Make a Course</a> ·
  <a href="docs/index.md">Docs</a> ·
  <a href="https://github.com/syntax-platform/syntax/issues">Report a Problem</a>
</p>

Syntax is a free place to learn by trying things. You drag a graph, put steps in order, build a line of maths or pick an answer. When you get one wrong, the page tells you what to look at and lets you try again.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/lesson-dark.webp" />
  <img alt="A lesson page about sound. Moving the amplitude slider makes the wave on the graph taller" src=".github/readme/lesson-light.webp" width="100%" />
</picture>

It works on a phone, with a mouse or with the keyboard alone.

<p align="center">
  <img alt="A wrong answer on a phone. The page says: Not yet. Count from the day after Wednesday. How many days are left after one week?" src=".github/readme/phone-wrong-answer.webp" width="30%" />
  <img alt="The sound lesson on a phone, in the dark" src=".github/readme/phone-graph.webp" width="30%" />
  <img alt="The Library on a phone, with a course open" src=".github/readme/phone-library.webp" width="30%" />
</p>

## Try It

Open [app.syntax1.one](https://app.syntax1.one/) and pick a lesson. You need no account. Your progress stays in your browser, and signing in brings it to your other devices.

There are eight courses to start with, about circuits, charts, counting, clocks, orbits, sound, sorting, and springs. A new Beta comes about once a day.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/library-dark.webp" />
  <img alt="The Library: courses on the left, and the lessons of Circuits That Decide on the right" src=".github/readme/library-light.webp" width="100%" />
</picture>

## Make a Course With Your AI

1. Open [Create](https://app.syntax1.one/create), sign in and choose Claude, ChatGPT, Gemini or Claude Code. It shows the steps for each. Some AI apps allow this only on certain plans.
2. Tell your AI what you want to learn, such as "Teach me to solve a pair of linear equations".
3. It plans the course and writes it. Syntax checks every page and sends back the ones that need fixing.
4. Your course appears in Create. Keep it to yourself, or publish it to Community.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset=".github/readme/create-dark.webp" />
  <img alt="Create with Claude connected and four courses made" src=".github/readme/create-light.webp" width="100%" />
</picture>

You can also write one by hand. A course is a single `.syntax` file, and one command starts it and another checks it:

```sh
npx @syntax-platform/course new my-course "My Course"
npx @syntax-platform/course check my-course.syntax
```

[Making a Course](docs/guides/making-a-course.md) explains the rest.

## Run It Yourself

You need [Node.js](https://nodejs.org/) 26 and npm.

```sh
git clone https://github.com/syntax-platform/syntax.git
cd syntax
npm run setup
npm run dev
```

Open [localhost:5189](http://localhost:5189/). You are signed in to a practice account that exists only on your computer, with its own server and database, so there is nothing to set up. The first start takes longer because it installs the server.

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Runs the app and its server |
| `npm test` | Runs the tests |
| `npm run build` | Checks the types and builds everything |

[Working on Syntax](docs/running/development.md) has the rest.

## How the Parts Fit

```mermaid
flowchart TB
  you(["You"]) --> app["The app<br/>src/site"]
  ai(["Your AI"]) --> mcp["The door for AIs, an MCP<br/>/mcp"]
  app --> server["The server<br/>server"]
  mcp --> server
  app --> rules["The course rules<br/>packages/course"]
  server --> rules
```

Everyone goes by the same rules. The app, the server and your AI all use `packages/course` to know what a course is and what is wrong with one.

| Folder | What is in it |
| :--- | :--- |
| [`src/site`](src/site) | The app: Home, Library, Community, Create and the lesson itself |
| [`server`](server) | Accounts, saved courses, live changes, and the door your AI comes in by |
| [`packages/mcp`](packages/mcp) | Browser connections, authoring tools and teaching guides |
| [`packages/course`](packages/course) | What a course is, the checker, and the command above |
| [`website`](website) | The front page at [syntax1.one](https://syntax1.one/) |
| [`docs`](docs/index.md) | Guides for learning, making courses and running Syntax |
| [`plan`](plan) | What Syntax is trying to be, and the decisions behind it |

## Help Out

Found something wrong or confusing? [Open an issue](https://github.com/syntax-platform/syntax/issues) and say what you saw. To change the code, read [AGENTS.md](AGENTS.md) first. It is written for people and for AIs. Keep a pull request to one change, and add pictures if it changes the screen.

## Licence

**Syntax as a whole has no licence yet.** You can read the code here, but until there is one, you do not have permission to reuse or share it. The course rules in [`packages/course`](packages/course) are the exception: they are [Apache-2.0](packages/course/LICENSE), so you can use them in your own work.

Syntax also contains other people's open work, and [THIRD-PARTY-NOTICES.md](THIRD-PARTY-NOTICES.md) credits it. The planet and asteroids at the top are adapted from [pixel art by Emcee Flesher](https://opengameart.org/content/super-dead-space-gunner-merc-redux-space-junkyard-environment), under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
