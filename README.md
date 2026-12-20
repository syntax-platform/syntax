<a id="top"></a>

<p align="center">
  <a href="https://syntax-platform.github.io/syntax/">
    <picture>
      <source media="(prefers-reduced-motion: reduce) and (prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/syntax-platform/.github/main/assets/banners/a-keys-still-dark.svg" />
      <source media="(prefers-reduced-motion: reduce)" srcset="https://raw.githubusercontent.com/syntax-platform/.github/main/assets/banners/a-keys-still-light.svg" />
      <source media="(prefers-color-scheme: dark)" srcset="https://raw.githubusercontent.com/syntax-platform/.github/main/assets/banners/a-keys-dark.svg" />
      <img alt="Syntax" src="https://raw.githubusercontent.com/syntax-platform/.github/main/assets/banners/a-keys-light.svg" />
    </picture>
  </a>
</p>

<h3 align="center">Lessons you do, not lessons you read.</h3>

<p align="center">
  <a href="https://syntax-platform.github.io/syntax/"><img alt="Open Syntax" src="https://img.shields.io/badge/Open_Syntax-141414?style=for-the-badge" /></a>
  <a href="https://syntax-platform.github.io/syntax-dev/"><img alt="Nightly" src="https://img.shields.io/badge/Nightly-141414?style=for-the-badge" /></a>
  <a href="https://github.com/syntax-platform/syntax/issues"><img alt="Issues" src="https://img.shields.io/badge/Issues-141414?style=for-the-badge&logo=github&logoColor=white" /></a>
</p>

Syntax is a free learning site. Each lesson is a short run of pages you work through: you pick an answer, drag a point on a graph, put steps in order or type a number, and when you get one wrong the page tells you why. There are eight courses in Math, Computing, Data and Science, open to everyone with no account. Progress is saved on your device, and signing in syncs it across devices. Sema, a pixel semicolon, keeps you company.

Courses are plain `.syntax` files. Anyone can write one, and Create helps you connect your own AI to write one for you.

## Where Things Are

`main` is the new Syntax. Work lands on `next` first and reaches `main` by pull request. The live site at [syntax-platform.github.io/syntax](https://syntax-platform.github.io/syntax/) updates when a Stable release is made; nightly builds go to [syntax-dev](https://syntax-platform.github.io/syntax-dev/) every six hours.

| Folder | What it holds |
| :--- | :--- |
| [`src/site/`](src/site) | The website: Home, Library, Profile, Search, Settings, the lesson player, Create and Sema. |
| [`courses/`](courses) | Syntax's own courses, one `.syntax` file each. |
| [`packages/course/`](packages/course) | The course core: the course format, its checker, checked edits with exact undo, and the `syntax-course` CLI. |
| [`server/`](server) | The course server, which keeps signed-in people's courses with a change log. |
| [`plan/`](plan) | Where things stand ([`STATE.md`](plan/STATE.md)) and every decision with its reason ([`DECISIONS.md`](plan/DECISIONS.md)). |

## Run It

You need Node.js and npm.

```sh
git clone https://github.com/syntax-platform/syntax.git
cd syntax
npm install
npm run dev
```

Open http://localhost:5189/. Add `?homePreview=forty-samples` to the address to see Home and Profile full of sample progress.

| Command | What it does |
| :--- | :--- |
| `npm run dev` | Starts the development server on port 5189. |
| `npm test` | Runs the tests. |
| `npm run build` | Checks types and builds the site. It must pass before a pull request. |
| `npm run preview` | Serves the built site. |

To check a course file: `cd packages/course && npm install && npx syntax-course check ../../courses/sample-modular-clocks.syntax`. Syntax's own courses live in the official course repository, [syntax-official-extensions](https://github.com/syntax-platform/syntax-official-extensions/tree/main/courses); `npm ci` puts the files `courses/official.json` names in `courses/`. The server has its own steps in [`server/README.md`](server/README.md).

## Contributing

Open pull requests against `next`, small and one change each, with screenshots at desk and phone sizes in light and dark. Read [`AGENTS.md`](AGENTS.md) first.

## License

There is no license file yet, so the default copyright applies and nobody else may copy, change or share the code. The owner will choose one.

<p align="right"><a href="#top">Back to top</a></p>
