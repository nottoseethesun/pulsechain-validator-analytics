# pulsechain-validator-analytics — Project Commands

Every command of pulsechain-validator-analytics, the owner's tools for
questions about PulseChain validators, with what each does and what to
type. Most run through npm, the package manager of Node, the program that
runs JavaScript outside a browser, from a `package.json`: those its top
`package.json` defines, which run from the repo's top folder, and those of
the two tools' packages, which run in each tool's folder. The rest run with
`node`, or `source`, at a terminal
([Commands Run Without npm](#commands-run-without-npm)). Four of the top
folder's commands run tools of crypto-price-fetchers, the owner's repo of
code his projects share, which this repo installs from GitHub, the
website that hosts his code: `api-keys`, its key manager, which saves and
lists the api keys; `github-project-deps`, its versions tool, which moves
crypto-price-fetchers to its newest main or its latest release; and
`lint` and `audit:actionlint`, its `run-actionlint`, which runs
actionlint, the checker of GitHub Actions workflow files, from its
official release.

Each command runs on both major versions of Node the repo supports: the
newest LTS (long-term support) version, today 26, and the version two
majors before it, today 24.

Companion to [`docs/engineering.md`](engineering.md), which covers how the
gates work. This file covers how to drive them.

---

## Table of Contents

- [Passing Flags](#passing-flags)
- [Api Keys](#api-keys)
- [Dependency Versions](#dependency-versions)
- [Developer Tools](#developer-tools)
- [Sindarin Sounds](#sindarin-sounds)
- [Test](#test)
- [Commands That Are Usually Not Run Alone](#commands-that-are-usually-not-run-alone)
- [The Tools' Own Packages](#the-tools-own-packages)
- [Commands Run Without npm](#commands-run-without-npm)
- [See Also](#see-also)

---

## Passing Flags

Run with `npm run <name>`; `start` and `test` also work without `run`.
Flags go after a `--` separator, which tells npm the rest belongs to the
script, as in the second of these two commands, which, in
`get-validator-payments/`, runs the payments calculator
([The Tools' Own Packages](#the-tools-own-packages)). npm puts them after
the script's own words, and Node's test runner reads its flags only
before the file pattern, so the first, which, in the top folder, runs the
tests whose names hold `getValidatorPayments` ([Test](#test)), runs Node
itself:

```sh
node --test --test-timeout=60000 --test-name-pattern="getValidatorPayments" "test/*.test.js"
npm start -- --ids=12345 --start=2026-01-01 --end=2026-02-01
```

A command that runs one of the repo's command lines passes `--help` on to
it, which then lists its options, examples of its common uses and its exit
codes: `npm start -- --help`, in a tool's folder.

---

## Api Keys

The tools send no api key today, but the repo has the key manager, which saves and lists the api keys, ready,
should a service that takes one be added.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `api-keys` | `set <service>`, `check-password`, `--help` | The key manager, crypto-price-fetchers'. Lists each key the project's `apiKeys` names, in the top `config-example.json` or your `config.json` beside it, saved or not, never showing a key's characters, and asks for each one not saved. It names none today. | `npm run api-keys` |

---

## Dependency Versions

crypto-price-fetchers is installed from GitHub, at the commit
`package-lock.json` keeps. One command, entirely optional, moves it.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `github-project-deps` | `main` or `release`; `--help` | crypto-price-fetchers' versions tool. Sets every dependency installed from GitHub to its project's main branch (`#main`) or latest release (`#semver:*`), then makes `package-lock.json` again from a fresh `node_modules`, so the newest commit of main, or the newest release, is installed. When the install fails, it puts `package.json` and `package-lock.json` back and installs `node_modules` again from them. | `npm run github-project-deps -- main` |

---

## Developer Tools

These commands check or fix the form of the code: `lint` runs the checks,
and `format` and `lint:fix` make the fixes the tools can make.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `format` | — | The write pass of Prettier, the package that formats code, over every JavaScript, JSON and YAML file. | `npm run format` |
| `knip:files` | — | The dead-code check: fails on any file nothing reaches. `lint` runs it. | `npm run knip:files` |
| `lint` | — | The linters: ESLint, which checks JavaScript against rules; markdownlint, which checks the form of Markdown files; Prettier in check mode; actionlint, which checks the GitHub Actions workflow files, run from its official release by crypto-price-fetchers' bin `run-actionlint`, which checks the release's SHA-256; and knip's check for files nothing uses. husky, the package that runs scripts at the hooks of git, the version-control program, runs it before each commit. | `npm run lint` |
| `lint:fix` | — | ESLint and markdownlint with their fixes, then `format`. | `npm run lint:fix` |

---

## Sindarin Sounds

The README's banner gives its caption in Sindarin, an Elvish language of
J. R. R. Tolkien's, beside the English, with a spoken reading. Two of
this repo's commands make them: `sindarin-sounds` works out the sounds
of a Sindarin text, which the caption's file of sounds is written from
([`docs/sindarin/pronouncing.md`](sindarin/pronouncing.md#the-tool)),
and `sindarin-reading` speaks a text's sentences from those sounds with
a neural voice ([The Steps](sindarin/pronouncing.md#the-steps)).

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `sindarin-sounds` | `<text-file>`, `--format <form>`, `--exceptions <file>`, `--help` | Prints the text of the file, written in Sindarin, as its sounds: in the International Phonetic Alphabet, with a dot between syllables and a mark before each stressed one; with `--format espeak`, as the phoneme codes that the Welsh voice of espeak-ng, a speech synthesizer, reads; with `--format json`, as one object for each word. `--exceptions` names a JSON file of the words not spelt by Sindarin's rules, each with its sounds. | `npm run sindarin-sounds -- text.txt --format json` |
| `sindarin-reading` | `--voice <file>`, `--figures <file>`, `--gloss <file>`, `--exceptions <file>`, `--out <file>`, `--espeak-ng <program>`, `--ffmpeg <program>`, `--help` | Speaks the Sindarin sentences of a gloss file with a Piper voice, a neural voice of Welsh speakers, raises the upper part of the voice's pitch range, and writes the reading as an MP3 file. The first five flags are required: the voice's `.onnx` file, which the repo does not keep; the JSON file of the reading's figures, its speaker, pace, pauses and rise; the gloss, whose sentences are spoken; the JSON file of the words not spelt by Sindarin's rules; and the file to write. `--espeak-ng` and `--ffmpeg` name those two programs, which must be installed, when they are not on the PATH. It ends with exit code 0 when the reading is written, and with 1 for a mistake in the arguments, a file it cannot read or that its check refuses, a program it cannot run or that fails, or a sound the voice does not take. | `npm run sindarin-reading -- --voice ~/sindarin/cy_GB-bu_tts-medium.onnx --figures assets/sindarin/caption.reading.json --gloss assets/sindarin/caption.gloss.json --exceptions assets/sindarin/caption.names.json --out reading.mp3` |

The commands that operate `sindarin-sounds`, run from the repo's top
folder, with the Sindarin text in a file, here `text.txt`:

```sh
npm run sindarin-sounds -- --help
npm run sindarin-sounds -- text.txt
npm run sindarin-sounds -- text.txt --format espeak --exceptions assets/sindarin/caption.names.json
npm run sindarin-sounds -- text.txt --format json
node bin/sindarin-sounds.js text.txt > sounds.txt
```

The first prints the help: the options, examples of the tool's uses and
its exit codes. The second prints the text in the International Phonetic
Alphabet. The third prints it as phoneme codes for espeak-ng, with the
two names of the banner's caption that are spelt by English rules,
Tolkien and PulseChain, given the sounds that file lists for them. The
fourth prints one JSON object for each word: its spelling, its sounds in
both forms, its count of syllables, the number of its stressed syllable,
and whether its sounds came from a file of exceptions. The fifth writes
the output to a file, and runs the tool with `node` to do it, since npm
prints the command it runs ahead of that command's output
([Commands Run Without npm](#commands-run-without-npm)).

`sindarin-sounds` ends with exit code 0 when it has printed the text, and with 1
for a mistake in the arguments, a file it cannot read, or a word with a
letter its rules do not cover.
[The Steps](sindarin/pronouncing.md#the-steps) gives the steps that make
the caption's file of sounds and its reading with it.

---

## Test

These commands run the gates: the tests and the audits. `check` runs all of
them, after the lint, and must pass before a commit and a push.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `audit:actionlint` | `--help` | Runs `run-actionlint --check`, a bin of crypto-price-fetchers: downloads every archive of the release of actionlint, the checker of GitHub Actions workflow files, that `lint` runs, and fails when one cannot be downloaded or its SHA-256 differs from the one crypto-price-fetchers pins; npm audit does not cover actionlint, which is no npm package. `audit:deps` runs it. | `npm run audit:actionlint` |
| `audit:deps` | — | `npm audit`, npm's check of the installed packages against known vulnerabilities, at the `high` threshold over the packages that ship (`--omit=dev`): the repo's and each tool's; then `audit:actionlint`. | `npm run audit:deps` |
| `audit:secrets` | — | secretlint, which looks for keys and credentials in files, across the repo. | `npm run audit:secrets` |
| `audit:security` | — | The security lint, `eslint-security.config.js`: the rules of eslint-plugin-security, against code open to attack, of eslint-plugin-no-secrets, against strings that look like keys, and crypto-price-fetchers' `no-secret-logging`, against printing a name that may hold a secret. | `npm run audit:security` |
| `check` | — | The full gate: `lint`, `test:coverage`, `audit:deps` (with `audit:actionlint`), `audit:security` and `audit:secrets`, in that order, stopping at the first that fails. | `npm run check` |
| `format:check` | — | Prettier in check mode; fails rather than rewriting. | `npm run format:check` |
| `test` | — | The tests, on Node's test runner. The tests whose names hold some words run as `node --test --test-timeout=60000 --test-name-pattern="executionAddressOf" "test/*.test.js"`, since Node reads that flag only before the file pattern. | `npm test` |
| `test:coverage` | — | The same tests with coverage, failing below 80% of lines covered. | `npm run test:coverage` |

`test` and `test:coverage`, and so `check`, pass `--test-timeout=60000`
to Node's test runner: a test or hook still running after a minute
fails, by name, and the rest of its file runs
([Tests](engineering.md#tests)).

---

## Commands That Are Usually Not Run Alone

npm runs this command itself, after another one.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `prepare` | — | Runs after `npm install`; installs the husky hooks. | automatic |

---

## The Tools' Own Packages

Each tool has a package of its own: run `npm ci` in its folder before
using it.

| Folder | Command | Description | Example |
| ------ | ------- | ----------- | ------- |
| `fetch-execution-address/` | `start` | Look up validators' execution addresses, through `bin/end-user/fetch-execution-address.js`. `npm start -- --help` lists the options, with examples and the exit codes. | `npm start -- --ids=12345` |
| `get-validator-payments/` | `start` | Work out validators' payments over a date range, through `bin/end-user/get-validator-payments.js`, reading the shipped defaults, `config-example.json`, with `config.json` in that folder laid over them. `npm start -- --help` lists the options, with examples and the exit codes. | `npm start -- --ids=12345 --start=2026-01-01 --end=2026-02-01` |

---

## Commands Run Without npm

These command lines run with `node`, or, for the password script,
`source`, at a terminal: the start file of each tool, in
`bin/end-user/`, the Sindarin sounds tool, in `bin/`, when its output
goes to a file, and the password script, in `bin/`. The key manager,
also in `bin/end-user/`, runs as the npm target `api-keys`, above. Each
Node command line answers `--help` with its options, examples of its
common uses and its exit codes; [the README's Run](../README.md#run)
shows each at work.

| Command | Flags | Description | Example |
| ------- | ----- | ----------- | ------- |
| `node bin/end-user/fetch-execution-address.js` | the flags of its `start` above | The address lookup, from any folder, as `npm start` runs it in `fetch-execution-address/`. | `node bin/end-user/fetch-execution-address.js --ids 12345` |
| `node ../bin/end-user/get-validator-payments.js` | the flags of its `start` above | The payments calculator, in `get-validator-payments/`, as `npm start` runs it, reading its shipped defaults, with `config.json` in the folder it runs in laid over them. | `node ../bin/end-user/get-validator-payments.js --ids 12345 --start 2026-11-20 --end 2026-11-21` |
| `node bin/sindarin-sounds.js` | the flags of `sindarin-sounds` above | The Sindarin sounds tool, as `npm run sindarin-sounds` runs it, without the lines npm prints ahead of a command's output, so that the output can be sent to a file. | `node bin/sindarin-sounds.js text.txt > sounds.txt` |
| `source ./bin/unlock-api-keys.sh` | `--help` | Asks for the key store's password, showing nothing typed, checks that it opens every key saved, and keeps it in `API_KEYS_PASSWORD` for the terminal, so the programs open their keys without asking. Runs in bash or zsh, and returns 0 when it keeps the password, 1 when it keeps none. `--help`, or `-h`, prints its help, asks nothing and returns 0. | `source ./bin/unlock-api-keys.sh` |

---

## See Also

- [`docs/engineering.md`](engineering.md) — the gates, the tests and CI,
  the checks GitHub Actions runs on each pull request and each push to `main`.
- [`docs/architecture.md`](architecture.md) — how the tools work.
- [LP Ranger's `docs/claude/CLAUDE-CI.md`](https://github.com/nottoseethesun/lp-ranger/blob/main/docs/claude/CLAUDE-CI.md)
  — the merge protocol of LP Ranger, the owner's bot that manages his 9mm V3
  liquidity positions, which these gates feed.
