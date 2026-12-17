# pulsechain-validator-analytics — Engineering Reference

The files the tools read, the gates every change passes, the tests, and CI:
the same gates, run on each pull request and each push to `main` by GitHub Actions, the service of GitHub,
the website that hosts the repo. For how the tools work, see
[`docs/architecture.md`](architecture.md); for every command, those the
repo's `package.json` files give npm, the package manager of Node, the
program that runs JavaScript outside a browser, to run and those run with
`node` or `source`, see [`docs/project-commands.md`](project-commands.md);
for the package the repo publishes on npm, the steps of a release and
the package's system test, see [`docs/publish-to-npm.md`](publish-to-npm.md).

The repo follows the coding standards of LP Ranger, the owner's bot that
manages his 9mm V3 liquidity positions: its `CLAUDE.md` and
`docs/claude/`, in
[nottoseethesun/lp-ranger](https://github.com/nottoseethesun/lp-ranger).

---

## Table of Contents

- [Quick Start](#quick-start)
- [Files on Disk](#files-on-disk)
- [The Unlock Script](#the-unlock-script)
  - [Usage](#usage)
  - [In zsh, by Hand](#in-zsh-by-hand)
- [The Gate: `npm run check`](#the-gate-npm-run-check)
- [Lint](#lint)
- [Tests](#tests)
- [Security Audits](#security-audits)
- [Dead Code Detection](#dead-code-detection)
- [npm 12](#npm-12)
- [CI and Branch Protection](#ci-and-branch-protection)
  - [The Eight Steps to `main`](#the-eight-steps-to-main)
- [The Listening Page](#the-listening-page)
- [Known Bugs](#known-bugs)

---

## Quick Start

The repo supports two major versions of Node: the newest LTS (long-term
support) version, today 26, and the version two majors before it, today
24. Every tool, every test and every npm command runs on both, and CI runs
the gate on each (below).

A working copy needs npm 12, which runs on Node 24 from 24.15 and on
Node 26 ([npm 12](#npm-12)), and the packages of the repo and of its two
tools. From the repo's top folder:

```bash
npm install --global npm@12   # npm 12, over the npm Node comes with, once
npm ci
npm ci --prefix fetch-execution-address
npm ci --prefix get-validator-payments
npm run check
```

`npm ci` installs crypto-price-fetchers, the owner's repo of code his
projects share, too, from npm, at the version `package-lock.json` keeps,
and so does `npm ci` in each tool's folder, at the version its own
lockfile keeps
([crypto-price-fetchers](architecture.md#crypto-price-fetchers) says how
a newer one is taken).

---

## Files on Disk

The programs read these files of the repo's as their shipped defaults.
Git, the version-control program that keeps the repo's history, keeps
them, and they hold no key. Over each, the program that reads it lays
the user's own `config.json` of the same folder, in the folder of the
user's own files, outside the repo: `config.json` over the top
`config-example.json`, which the key store reads, and
`fetch-execution-address/config.json` and
`get-validator-payments/config.json` over the tools'. The key store keeps
the keys there too, in `api-keys.json`, so a key stays on the user's
computer ([The User's Files](architecture.md#the-users-files)).

| File | What it holds |
| ---- | ------------- |
| `config-example.json` | The project's shipped list of the services whose keys the programs send, `apiKeys`, empty today, which the user's `config.json` may replace. |
| `fetch-execution-address/config-example.json` | The address lookup's shipped defaults: `beacon_url`, the beacon node's api it asks unless `--beacon-url` names another, and `request_timeout_ms`, how long a lookup may go without an answer. `SETTINGS_SCHEMA`, in `execution-address.js`, checks it and the user's file. |
| `get-validator-payments/config-example.json` | The payments calculator's shipped defaults: every setting it reads. `SETTINGS_SCHEMA`, in `fetch-validator-payments.js`, checks it and the user's file. |

The `.gitignore` names `api-keys.json`, in any folder, and a
`config.json` beside each `config-example.json`, so a file of a user's
of those names in the repo's folders, which no tool reads, is never
committed.

---

## The Unlock Script

The key store of crypto-price-fetchers keeps a project's api keys in
`api-keys.json`, encrypted with one password, and its key manager,
`bin/end-user/manage-api-keys.js`, which `npm run api-keys` runs in a
clone and the command `pulsechain-validator-analytics-api-keys` runs
where the package is installed with `npm install --global`, saves and
lists them.
`bin/unlock-api-keys.sh` asks for the key store's password once, showing
nothing of what is typed, checks that it opens the keys saved, and keeps
it for the terminal in `API_KEYS_PASSWORD`, so a program opens its keys
without asking; the tools send no key today. It runs in bash or zsh, the
default shell of macOS, and with `source`, since a script run as a
program cannot set anything in the terminal that started it; no program
runs it. It is a copy of crypto-price-fetchers' script, which
`test/api-keys.test.js` holds it to, so a change to it is made there. It
finds the top folder, of the clone or of the installed package, as the
one above its own, and runs the key manager there, at
`bin/end-user/manage-api-keys.js`. From the repo's top folder:

```bash
source ./bin/unlock-api-keys.sh
```

### Usage

From any other folder, by the script's path:

```bash
source /path/to/pulsechain-validator-analytics/bin/unlock-api-keys.sh
```

Where the package is installed with `npm install --global`, the script
is in the package's folder, in the folder of installed packages that
`npm root --global` prints:

```bash
source "$(npm root --global)/pulsechain-validator-analytics/bin/unlock-api-keys.sh"
```

Its help, which asks nothing and keeps no password:

```bash
source ./bin/unlock-api-keys.sh --help
```

Closing the terminal forgets the password, as does
`unset API_KEYS_PASSWORD`.

### In zsh, by Hand

The script finds the repo's folder by a different line in bash and in
zsh. crypto-price-fetchers' tests source its copy in bash, and, run by
hand, in zsh ([In zsh, by Hand](https://github.com/nottoseethesun/crypto-price-fetchers/blob/main/docs/engineering.md#in-zsh-by-hand), in its
`docs/engineering.md`, says how), in the same place beside its key
manager as here; the tests here run only the script's help, in bash: the
automated tests rely on Node and on programs every computer they run on
has, bash, git and the programs a shell script calls, such as cat,
and zsh is not on every such computer (Debian and Ubuntu, for example, do
not install it), so, by the owner's rule, its steps are run by hand. To
check this copy in zsh, on a computer with zsh, such as a Mac, start zsh,
and from the repo's top folder:

1. Run `source ./bin/unlock-api-keys.sh --help`. It prints its help, and
   asks nothing.
2. Run `zsh ./bin/unlock-api-keys.sh`, which runs it as a program. It
   says "Run it with source, so it can keep the password in this
   terminal:", and `echo $?` prints 1.
3. Run `cd ~`, then source the script by its whole path, as
   `source /path/to/pulsechain-validator-analytics/bin/unlock-api-keys.sh`.
   Its question names the folder the repo is in, as "Password for the api
   keys of pulsechain-validator-analytics:", which shows that zsh's line
   found the folder. Press Enter alone: it says "No password was typed,
   so none is kept.", and `echo $?` prints 1.
4. Source it again, and type any password, which shows nothing typed. No
   key is saved here, since the tools send none today, so any password is
   kept: it says that no key is saved, then "API_KEYS_PASSWORD is set for
   this terminal.", and `echo $?` prints 0. Run `unset API_KEYS_PASSWORD`
   to forget it.

---

## The Gate: `npm run check`

`npm run check` runs every gate, in order, and stops at the first that
fails: the lint, the tests with coverage, then the five security audits. It
must pass before every commit and push, and CI runs it on Node 26, the
newest LTS (long-term support) version, and on Node 24, the oldest the repo
supports.

---

## Lint

The lint checks each file's form before any test runs: the rules the code
follows, its formatting, the workflows, and files nothing uses.
`npm run lint` runs six tools: four npm packages, and actionlint and
zizmor, programs their authors publish for each system, which the
table's fourth and fifth rows explain:

| Tool | Configured in | What it does, and what it holds the repo to |
| ---- | ------------- | ------------------------------------------- |
| ESLint | `eslint.config.js` | Checks JavaScript against rules: LP Ranger's, with no warning allowed: cyclomatic complexity ≤ 17, ≤ 500 lines of code a file (blank lines and comments not counted), lines ≤ 80 characters but strings, template literals, regular expressions, urls and comments, `===`, no unused name, no `var`, `const` where nothing is reassigned, no `Math.random`, no comment that tells Prettier, the formatter in the row below, to skip code, and every import resolved. And `no-or-default`, crypto-price-fetchers' rule against `a \|\| b` whose value is kept, as a default is, when `b` is no boolean: `\|\|` takes its fallback for every falsy value, so a default is written with `??` or an explicit check. |
| markdownlint | `.markdownlint-cli2.jsonc` | Checks the form of Markdown files, with LP Ranger's settings, over every Markdown file. |
| Prettier | `.prettierrc`, `.prettierignore` | Formats code; in check mode, it fails when its formatting would change any JavaScript, JSON or YAML file. |
| actionlint | crypto-price-fetchers' `actionlint/release.js` | Checks the GitHub Actions workflow files, in `.github/workflows/`, for mistakes in their syntax, their expressions and the shell scripts their steps run. The lint runs the official release of actionlint, rhysd's program, through `run-actionlint`, a bin of crypto-price-fetchers: the first run downloads the archive for its system, refuses it unless its SHA-256 is the one crypto-price-fetchers pins, and keeps the program in `node_modules/.cache/actionlint/`, which later runs use. |
| zizmor | crypto-price-fetchers' `zizmor/release.js` | Checks the GitHub Actions workflows, and any action the repo defines, for security problems, and fails on a finding of high severity, such as an action named by a tag, which its owner can move to other code, rather than by a commit. The lint runs the official release of zizmor, zizmorcore's program, through `run-zizmor`, a bin of crypto-price-fetchers, on the repo's top folder with `--min-severity high`: the first run downloads the archive for its system, refuses it unless its SHA-256 is the one crypto-price-fetchers pins, and keeps the program in `node_modules/.cache/zizmor/`, which later runs use. zizmor runs with `--offline`, so it asks GitHub nothing. |
| knip | `knip.json` | Finds files outside `test/` that nothing imports or runs, and fails on any. See [Dead Code Detection](#dead-code-detection). |

The lint covers both tools, whose imports resolve once their own packages
are installed. husky, a package that runs scripts at git's hooks, runs
`npm run lint` before each commit (`.husky/pre-commit`); this repo's
`prelint` script installs the hook each time `npm run lint` runs, so it
is in place once `npm run lint` or `npm run check` has run. It is in
`prelint` rather than in `prepare`, which npm runs each time it packs the
repo ([Its Fields](publish-to-npm.md#its-fields)). `npm run format` or
`npm run lint:fix` fixes formatting. No rule is ever switched off in a
file, no file is left out of the lint, and a file over 500 lines is split,
not excused.

---

## Tests

The tests are in `test/`, on Node's test runner. They ask nothing outside
the computer: the tools run against a stand-in beacon node and rpc
endpoint, served on a local port. The one test that asks services
outside the computer, `lxd-package.test.js`, the system test of the
package on npm, is in `test/system/`, which the pattern `npm test` and
`npm run test:coverage` run, `test/*.test.js`, leaves out: it runs only
when asked, with `npm run test:lxd`, and never in the gate
([The System Test of the Package](publish-to-npm.md#the-system-test-of-the-package)).

| Test | What it covers |
| ---- | -------------- |
| `execution-address.test.js` | Reading an address from withdrawal credentials of the 0x01 or 0x02 kind, in EIP-55's mixed case, none from those of the 0x00 kind, and the lookup, by index or public key, an error in place of an address, a beacon node that does not answer within the time limit given among them; and the lookup's settings: the shipped defaults, which name PulseChain's own beacon api and 30 seconds for a lookup, a `config.json` laid over them or missing, and shipped defaults that leave a setting out, or a `config.json` with a key no setting has or a value of the wrong kind, refused, each problem naming its file. |
| `validator-payments.test.js` | The payments calculator: withdrawals by address in EIP-55's mixed case, a partial withdrawal of the size PulseChain pays today counted in full with the settings shipped, and a full exit, the withdrawal at or after the validator's withdrawable epoch, counted only above the stake, none when penalties left less; tips by fee recipient, a legacy transaction's among them; validators by index or public key, a slot with no block, a request tried again, the genesis time among them, after the waits `retry_delay_ms` sets, an answer whose body does not come in time given up on, a proposed block asked for again, the slot's withdrawals still counted once, a run that fails on a block or receipt it cannot read, a proposed block and a receipt each asked for five times, a proposed block whose six receipts each fail once read with each receipt asked again by itself, and its refusals of a validator it cannot find and of none. |
| `validator-payments-period.test.js` | The period the payments calculator counts, from its first second to its last, in seconds since 1970, each block in the period in which it was finalized: the genesis time, the chain's newest block, the finality of the states at the slot before the period and at its last, and the validator asked first, then the slot of each hour from the period's first second to its last; a slot at the period's first second and one at its last counted, and neither when the period starts a second later and ends a second sooner; a slot a second after the period left out; a period that starts before genesis counted from genesis's block, no state before it asked for; with finality two slots behind, the blocks of the two hours before the day, finalized in it, counted, and those of its last two hours left to the next day; the result's `periodOver` and `blocksCounted`, the first and last slots of the range counted with their times in UTC, given even when those slots hold no block; a period not yet over counted only to the blocks finalized so far, no slot after them asked for, the run saying so before the scan, above the totals and in its result, `periodOver` false; none counted, and none asked for, when no block was finalized in the period, `blocksCounted` null, and when none was so far in one not yet over; a first or last second that is no whole number of seconds, a date among them, a period that holds no slot, and one that has not begun on the chain, before a state's finality or a validator is asked, refused; and a run that fails when a state's finality cannot be read after every attempt, and at once, after one request, when the node does not keep the state. |
| `validator-payments-config.test.js` | The payments calculator's settings, `readConfig`: a config.json that holds to its schema read, each setting it leaves out taken from the shipped defaults, the shipped defaults alone when there is none, shipped defaults that leave a setting out or are missing refused, one with a key no setting has or a value of the wrong kind refused, listing every problem, each naming the file read as it was given, a time limit or a wait Node's timers cannot keep refused, a `timezone` named in full, in any letter case, UTC or null read and any other, an abbreviation such as EST among them, refused, and the settings shipped, held to PulseChain's slot length, epoch length and stake. |
| `validator-payments-amounts.test.js` | The payments calculator's amounts, added up as BigInt and written as exact decimal PLS: a full exit's payment above the stake, from an amount in gwei above 2^53, and two partial withdrawals of 0.1 and 0.2 PLS that make 0.3. |
| `validator-payments-retries.test.js` | The payments calculator's retries, through the seam of `retry`, a wait and printers of the test's own: a wait, and the words that it tries again, only when another attempt follows, and the answer of the attempt that succeeds. |
| `local-time.test.js` | How the payments calculator's command line reads a moment in a time zone (`get-validator-payments/local-time.js`): a date and a time written `YYYY-MM-DD HH:MM:SS` on the 24-hour clock, with any other way of writing them, a time past 23:59:59 and a day the calendar does not have refused; a time zone named in full, in any letter case, an older name among them, or UTC, with an abbreviation such as EST, an offset and a name that is no zone refused; the computer's time zone, from TZ, and none when Node cannot read it, from a TZ that names no zone or one set empty; and the moment of a date and time in a zone, with the offset the zone had then, to the second, none for a time its clocks skip and two for one they show twice. |
| `command-lines.test.js` | Both command lines, run as their owner runs them, with a folder of the user's own files of the tests' own, whose `config.json` files are handed to them empty through crypto-price-fetchers' preload of stand-in settings, or written there by a test: their help, the address lookup's, from a copy of it, with the beacon api of the copy's `config-example.json`, one of the test's own, as `--beacon-url`'s default, their output, the payments calculator's JSON with whether the period is over and the blocks counted among it, their refusals and their exit codes, the payments calculator's help naming the computer's time zone, the payments calculator run in a folder outside the repo, reading the user's `config.json`, a `--beacon-url` that is no http or https url, a copy of the address lookup in a temp folder run with a refused `config.json`, whose help shows the copy's shipped default and whose other runs stop, with one whose beacon api takes the shipped one's place, with one whose `request_timeout_ms` of 200 ends its wait for a beacon api that never answers, the error printed in the validator's place, and with shipped defaults that leave the beacon api out, which stop every run, and a payments `config.json` with a `gwei_to_pls` of "abc" or of no power of ten, a `concurrency` of "two", or several problems at once, each with the file's full path, among the refusals; and each start file in `bin/end-user/` run with only the packages `npm ci` installs in its tool's folder, from a temp folder that holds a copy of it beside links to that folder, to `lib/`, the code both tools share, and to `tools/`, whose one-time migration's code they import. |
| `command-line-period.test.js` | The payments calculator's command line, run as its owner runs it, and its period: `--start` and `--end` read in the computer's time zone, from TZ, in the one `--tz` names, in any letter case, or in `timezone` of the user's `config.json`, whose place `--tz` takes, and the period printed in that zone and in UTC; an abbreviation such as EST refused as `--tz` and as `timezone`; a computer whose time zone Node cannot read, from a TZ that names no zone or one set empty, stopping a run that names none; a day the calendar does not have, a date typed without its time, as a shell passes a date and time typed without quotes, a time the zone's clocks skip or show twice, and a `--start` after `--end`, refused, naming the option, before anything is asked; and a run whose output's reader stops reading, as `head` does, ending with exit code 1. |
| `command-line-help.test.js` | Every command line's help, `--help` and `-h`, and its help into a pipe closed before it is written, which must end with exit code 0 and nothing on stderr, each run with the owner's settings files handed to it empty: the two tools', the key manager's, that of the builder of the site on GitHub Pages, that of the program that moves a clone's files of the user's, `bin/unlock-api-keys.sh`'s, run with bash, and those of the bins of crypto-price-fetchers the npm targets run, `run-actionlint` and `run-zizmor`, each with its options, examples and exit codes, by crypto-price-fetchers' checks (`crypto-price-fetchers/lib/command-line-help`); that its list holds every command line the repo runs, every bin of crypto-price-fetchers among them; and that the help of each command the package on npm gives, run from a clone, names both its forms, the command an install from npm gives and the clone's. |
| `npm-package.test.js` | The package on npm ([The Package](publish-to-npm.md#the-package)): its name, the repo's, and its repository on GitHub, no `private`, its commands, `fetch-execution-address`, `get-validator-payments` and `pulsechain-validator-analytics-api-keys`, each the start file in `bin/end-user/` that a clone runs, whose first line has the system run it with Node, no `main`, and no script npm runs as it installs or packs it, husky's hook installed by `prelint`; its exports, the address lookup's module, the payments calculator's and the reading of a date and time in a time zone, each imported by the package's own name as the repo's own module; and what `npm pack --dry-run` lists: the commands' start files, those modules, every file of the repo's own they import, the shipped settings they read, `bin/unlock-api-keys.sh`, the files of `docs/`, each tool's README, `LICENSE`, the README and `package.json`, and nothing else, each a file git keeps, and no package imported but those `dependencies` names; and the check the system test makes of an installed package, made of the repo linked as the package in a temp project's `node_modules`: each module it exports imported by the package's name and run, with the beacon api of the settings it ships, when the folder of the user's own files holds no `config.json`. |
| `run-programmatically.test.js` | The examples of `docs/run-programmatically.md`, which the README's Run Programmatically links: its install, which installs the package by its name, with no override, as the repo names none; each use one block of JavaScript, which imports only from the package, only the subpaths its `exports` names and only the names those modules export; and each example run as pasted, in a temp folder whose `node_modules` holds the package as a link to the repo, against the stand-in: the execution addresses, in EIP-55's form, and `NOT_SET`'s words for withdrawal credentials of the 0x00 kind, from the beacon api of the user's `config.json` of the address lookup, in a folder of the user's own files of the test's own; the totals of 1 January 2026 in UTC, both ends counted, with the period over and the blocks counted; and New York's 2026, with its blocks counted, with a payment at midnight UTC on 1 January 2027, 19:00 in New York, counted and one at midnight UTC on 1 January 2026 not. |
| `api-keys.test.js` | The keys `config-example.json` lists, none today, read with no `config.json` of the owner's; the key manager, which saves and lists the api keys, and keeps them, with the `config.json` that lists their services, in the folder of the user's own files, where a `config.json` that names a service the key store does not know is refused; and the copy of `bin/unlock-api-keys.sh`, the script that keeps the password for a terminal ([The Unlock Script](#the-unlock-script)). |
| `own-folder.test.js` | The folder of the user's own files (`lib/own-folder.js`, [The User's Files](architecture.md#the-users-files)): `pulsechain-validator-analytics` in the folder `XDG_CONFIG_HOME` names by its full path, and in `~/.config` when it names none or a relative path; each tool's `config.json` in a folder of the tool's name; and crypto-price-fetchers' `settingsFolder`, which the caller hands it, given the project's name and the environment. |
| `files-left-in-clone.test.js` | This repo's use of crypto-price-fetchers' code for the files of a user's that a clone kept in its own folders, whose own tests cover finding, wording and moving them ([The User's Files](architecture.md#the-users-files)): each file of `CLONE_FILES` (`tools/migration/clone-files.js`) ignored by git at its place in the clone; the migrate program's help, which names each and the folder of the user's own files; and the address lookup, the payments calculator and the key manager, each stopping, with exit code 1, on such a file handed to it as a stand-in, naming it and `node bin/migrate-to-config-under-home-dir.js`, and each answering `--help` all the same. |
| `repo-checks.test.js` | The repo's tracked files, by crypto-price-fetchers' checks (`crypto-price-fetchers/lib/repo-checks`): every EVM address in EIP-55's form, every npm target named in `docs/project-commands.md`, every test file and helper named in this doc or `CLAUDE.md`, every link in a doc pointing at a file, folder or heading the repo keeps, and every path in a code span that starts at the doc's own folder, at a file or folder it keeps, no committed `config.json`, a `config-example.json` beside every one the `.gitignore` names, and a README within the 65,536 characters of it that npm's registry keeps and the package's page on npm shows. |
| `readme-banner-caption.test.js` | The README's banner: the caption beneath the image is the image's alt text word for word, in two paragraphs, and the paragraph after the caption is a link, whose words begin "Listen to the caption in Sindarin,", to the repo's site on GitHub Pages ([The Listening Page](#the-listening-page)). |
| `pages-site.test.js` | The site on GitHub Pages ([The Listening Page](#the-listening-page)): the README's banner as the builder reads it, a paragraph written over several lines and a colon within the Sindarin among its cases, and a README with no banner, a caption that is not two paragraphs in italics, a second paragraph that does not introduce its Sindarin, or no link beneath the caption refused; a page's values written in place of their names, with the characters HTML reads as markup written as text, and a page that asks for a value the site has not, or has no place for one, refused; the site built from this repo, its page and the reading's audio file and no other, one player with its controls that plays nothing by itself, the audio file as the repo keeps it, the README's caption on the page, its Sindarin marked as Sindarin and named as the words of what the player plays, a second build over the first, and a folder that holds another file refused; and the builder's command line, its files printed with exit code 0, and exit code 1 for such a folder and for no folder named. |
| `dependencies.test.js` | crypto-price-fetchers installed from npm by the same caret range of its versions, from 2.5.0, by the top package and each tool's, each lockfile installing a version that range takes, compared by semver, npm's library for versions; every dependency in each `package.json`, and every package each lockfile holds, from npm's registry, none from git or a url; no package with an install script, and no `allowScripts`; and the repo's licence, the Apache License, version 2.0, named alike in each `package.json`, each lockfile, the README and `LICENSE`. |

`test/helpers/` holds the stand-ins, and the check of an installed
package:

- `stand-in-pulsechain.js` serves a beacon api, its genesis time, newest
  block, each state's last finalized epoch, validators and blocks, and an rpc endpoint, its execution blocks and
  receipts, from what a test gives, answers 404 for a state a test says
  the node does not keep, and fails a path, the rpc endpoint's
  `/rpc` among them, or a json-rpc request by its method and first
  parameter (`rpcFailures`), as many times as the test says.
- `payments-chain.js` builds the chain the payments tests share: a day of
  hour-long slots, an epoch a slot, each block final in its own slot
  unless a test sets a lag or a longer epoch, the tests' validator and
  another, and blocks that pay
  nothing unless a test says otherwise; the period they ask about, that
  day, as the command line takes it with `--tz UTC` and in seconds, as
  `getValidatorPayments` takes it, and the blocks a run over it counts,
  as its result gives them; the settings a run against it takes,
  retries a millisecond apart; and `paymentsFrom`, which runs the
  calculator against it.
- `command-line-run.js` runs a program in a child process, a tool's
  command line or an example of `docs/run-programmatically.md`, with a
  folder of the user's own files of the tests' own in `XDG_CONFIG_HOME`,
  whose `config.json` files are handed to it empty through
  crypto-price-fetchers' preload of stand-in settings, or with settings
  files a test writes into a folder of its own, laid out as the folder of
  the user's own files (`ownSettingsIn`), with the files of a user's that
  a clone kept hidden from it (`cloneFilesHidden`), and more of the
  environment, such as TZ, when a test gives it. The hiding is
  crypto-price-fetchers' preload
  (`crypto-price-fetchers/util/migration/clone-files-hidden`), which hides
  from `fs.existsSync` each file `CLONE_FILES` names, on which a command
  stops ([The User's Files](architecture.md#the-users-files)), so no test
  depends on whether a clone of the owner's holds them; it is loaded
  before the preload of stand-in settings, so a test hands a run such a
  file as a stand-in.
- `installed-package.js` builds the check of an installed package that
  the system test of the package makes in a container of LXD, and
  `npm-package.test.js` makes of the repo: a program that imports each
  module the package's own `package.json` exports, by the package's name,
  and uses each with no request outside the computer, and what it prints
  when each imports and works
  ([The System Test of the Package](publish-to-npm.md#the-system-test-of-the-package)).
- `known-bug.js` declares a known-bug test.

`npm run test:coverage` fails below 80% of lines covered. Code written to
check something goes into the tests, so it is kept and run again rather
than written again.

`npm test` and `npm run test:coverage` pass `--test-timeout=60000` to
Node's test runner, so a test or hook still running after a minute fails,
by name, and the rest of its file runs: on Node 24 and 26, a test whose
promise never settles would otherwise keep its file running until the
run is stopped. The limit is per test, a minute, as in LP Ranger; the
slowest test today takes up to about 2 seconds, on a computer and
on CI. It cannot end a test that
waits for a child process synchronously, as `spawnSync` does, which holds
its file's thread, nor a test file that leaves a timer running, whose
process never exits: [CI and Branch Protection](#ci-and-branch-protection)
says how CI ends those, and a run on a computer waits until it is
stopped. `--test-force-exit`, which would end such a file, is left out,
since it would hide the timer left running.

---

## Security Audits

Five audits look for security problems: in the packages the repo and its
tools install, through npm audit, npm's check of installed packages against
known vulnerabilities; in the release of actionlint the lint runs, and in
that of zizmor; in the code, through ESLint with security rules; and in
the text of every file, through secretlint, which looks for keys and
credentials.

| Command | What it runs | What it catches |
| ------- | ------------ | --------------- |
| `npm run audit:deps` | `npm audit --audit-level=high --omit=dev`, for the repo and each tool, then `npm run audit:actionlint` and `npm run audit:zizmor` | Known vulnerabilities, of high severity or worse, in the packages that ship; then what the next two rows say. |
| `npm run audit:actionlint` | `run-actionlint --check`: downloads every archive of the actionlint release crypto-price-fetchers pins | An archive that cannot be downloaded, or whose SHA-256 differs from the one pinned. npm audit does not cover actionlint, which is no npm package; the lint makes the same check on the one archive it runs. |
| `npm run audit:zizmor` | `run-zizmor --check`: downloads every archive of the zizmor release crypto-price-fetchers pins | An archive that cannot be downloaded, or whose SHA-256, or its program's, differs from the one pinned. npm audit does not cover zizmor, which is no npm package; the lint makes the same check on the one archive it runs. |
| `npm run audit:security` | ESLint with `eslint-security.config.js` | Code open to attack (eslint-plugin-security), strings that look like keys (eslint-plugin-no-secrets), and printing a name that may hold a secret (`no-secret-logging`, from crypto-price-fetchers). |
| `npm run audit:secrets` | secretlint, with `.secretlintrc.json` and `.secretlintignore` | Keys and credentials in any file. |

The security lint follows LP Ranger's: no warning allowed, with
`detect-non-literal-fs-filename` and `detect-object-injection` off.

---

## Dead Code Detection

A file nothing in the repo uses is dead code. knip finds such a file: it
follows the imports from each entry point, a file that a program or a test
starts from, and reports any file it never reaches. `npm run knip:files`
fails on one, as in LP Ranger. The two command lines are started by their
paths rather than imported, so `knip.json` names them as entry points,
with the security config and the tests. The builder of the site on GitHub
Pages, `bin/build-pages-site.js`, is run by an npm target, and knip takes
a file that a target of `package.json` runs as an entry point too, and each
module the package on npm exports, as `exports` in `package.json` names
it. knip's plugin for Node's test
runner, which `npm test` runs, also takes every file under `test/` as an
entry point, so knip reports no file there: `test/helpers/known-bug.js`,
which nothing imports while no bug is known, among them. Unused exports
are not gated.

---

## npm 12

The repo is built with npm 12, whose defaults limit what an install
fetches and runs, as npm 12.0.0's release notes list. An install fetches
no dependency from git or from a url (`allow-git` and `allow-remote` are
`none`), so every dependency of the three folders, crypto-price-fetchers
among them, comes from npm's registry, by a range of versions
(`test/dependencies.test.js` holds them to it). And it runs no
dependency's install script, its `preinstall`,
`install` or `postinstall`, unless `allowScripts`, in the `package.json`
of the folder installed, names the package; `npm install-scripts ls`
lists each installed package whose script `allowScripts` does not name.
No package the top folder, `fetch-execution-address/` or
`get-validator-payments/` installs has an install script, so none of
their `package.json` files has `allowScripts`.

npm 12 runs on Node 24 from 24.15, and on Node 26. Node 24 and 26 come
with npm 11, so a working copy installs npm 12 over it once, as
[Quick Start](#quick-start) does, and each job of CI that runs npm
installs it after setting up Node: the major version `NPM_VERSION` names
at the top of its workflow. zizmor reports that step, of low severity, as
a package installed outside a lockfile; the lint fails only on a finding
of high severity ([Lint](#lint)). A newer major version of npm changes
`NPM_VERSION` in `ci.yml`, `security-audit.yml`, `pages.yml` and
`publish.yml`, and the docs.

---

## CI and Branch Protection

CI runs the gate again on GitHub, so a change reaches `main` only after it
passes there too. Two workflows run on every push to `main`, every pull
request to `main`, and by hand:

| Workflow | Job | Runs |
| -------- | --- | ---- |
| `ci.yml` | check-latest-nodejs-lts (Node 26), check-oldest-nodejs-supported (Node 24) | `npm run check`, after installing npm 12, then the repo's packages and each tool's. |
| `security-audit.yml` | Dependency Audit, Security Lint, Secret Scan | Each audit as a job of its own, after installing npm 12, then the repo's packages; Dependency Audit runs `npm run audit:deps`, so the checks of actionlint's and zizmor's archives with it. |

The two checks of `ci.yml` are named for their roles, not their Node
versions, so moving to newer versions renames no check. Each stops at 20
minutes (`timeout-minutes`), where it takes under two, which ends a hang
no test's time limit can ([Tests](#tests)).

`main` is protected: a change reaches it only by a pull request whose five
checks, those five jobs, have passed. Force pushes and deletion are
refused. Merges are merge commits, never squashed, and no branch is
deleted. A change takes
[the eight steps to `main`](#the-eight-steps-to-main) to get there.

A third workflow, `pages.yml`, deploys the repo's site on GitHub Pages on
every push to `main`, and by hand; it is no check of a pull request
([The Listening Page](#the-listening-page)). A fourth, `publish.yml`,
stages a version of the package on npm when the owner publishes a
release on GitHub, and is no check of a pull request either
([The Workflow That Stages a Version](publish-to-npm.md#the-workflow-that-stages-a-version)).

The four workflows name each action they run by the commit of one of
its releases, with the release in a comment, as
`actions/checkout@d23441a48e516b6c34aea4fa41551a30e30af803 # v6.1.0`: the
owner of an action can move a tag, such as `v6`, to other code, while a
commit's name is a hash of its files, so it always names the same code.
zizmor, in the lint, fails on an action named by a tag ([Lint](#lint)).

### The Eight Steps to `main`

A change goes from a branch of its own to `main` in eight steps. They are
LP Ranger's, copied from its `docs/claude/CLAUDE-CI.md` as of its commit
`22b1d4c`, with this repo's gate and checks in place of LP Ranger's. Their
principle: GitHub is shared, so a failure is caught on this computer, and
none ever shows there. Steps 6 and 8 use `gh`, GitHub's command-line
program.

| Step | What | Command or action |
| ---- | ---- | ----------------- |
| 1 | Make the change on a branch of its own | Never commit on `main`. |
| 2 | Run the gate on the branch | `npm run check` ([The Gate](#the-gate-npm-run-check)). |
| 3 | Check the branch merged into `main`, here, only with the owner's word, asked each time | `git checkout main && git merge <branch>`, then `npm run check`, which shows that the merged result passes before anything reaches GitHub. |
| 4 | Undo that merge | `git reset --hard origin/main`, which puts `main` back as GitHub holds it. |
| 5 | Push the branch to GitHub | `git push -u origin <branch>`. CI does not run on the push of a branch; it runs on the pull request of step 6. |
| 6 | Open the pull request, and merge it on GitHub | `gh pr create`, then `gh pr checks <number> --watch`, which waits for the five checks, then `gh pr merge <number> --merge`: never squashed, and the branch never deleted. |
| 7 | Bring `main` here | `git checkout main`, then `git pull origin main`. |
| 8 | Check `main`'s CI | `gh run list -b main -L 3`: the runs of `ci.yml`, `security-audit.yml` and `pages.yml` on the merge commit passed, before new work starts. |

Step 2 catches a problem before it reaches anything shared. Steps 3 and 4
catch a conflict, or a failure of the merged result, here, then put
`main` back, so the checks of step 6 do not fail. Step 3 is the one step
that needs the owner's word, each time: it is the only step that leaves
the branch, and LP Ranger's rules forbid checking out `main` until the
owner says so
([Git & CI](https://github.com/nottoseethesun/lp-ranger/blob/main/docs/claude/CLAUDE-BEST-PRACTICES.md#git--ci)).
From outside, `git checkout main && git merge` cannot be told from a
merge, so the question says that step 4 puts `main` back. Without the
owner's word, the change goes on to step 5, and the checks of step 6
carry the risk step 3 would have taken. Step 6 merges through a pull
request, never a push to `main`, so that branch protection holds the
merge to its five checks: check-latest-nodejs-lts,
check-oldest-nodejs-supported, Dependency Audit, Security Lint and
Secret Scan.

The rules of the steps:

- Never push to `main`. A change reaches it by a pull request on GitHub.
- Never commit on `main`. A change is made on its branch first.
- Format before a commit: `npm run format` runs Prettier over every file
  it formats, then `npm run check` runs again. Prettier can lengthen a
  file past the lint's limit of 500 lines, so formatting first keeps
  that count true. The `npm run lint` that husky runs before each commit
  checks the format and never rewrites it, so a file not formatted stops
  the commit, rather than changing under a check that has passed.
- Never skip the gate: `npm run check` runs before every push.
- Never merge a branch whose checks failed: `gh pr checks <number> --watch`
  shows the five passed before `gh pr merge` runs.
- Never delete a branch: `gh pr merge` runs without `--delete-branch`. A
  branch costs nothing and keeps its history.

---

## The Listening Page

The README's banner gives its caption twice, in English and in Sindarin,
an Elvish language of J. R. R. Tolkien's, and the link beneath the caption
opens a page that plays a spoken reading of the Sindarin. That page is the
repo's site on GitHub Pages, GitHub's service that serves the files a
repo's workflow uploads as a website, at
<https://nottoseethesun.github.io/pulsechain-validator-analytics/>. The reading has a page of its own because GitHub's page for an
audio file kept in a repo has no player: it hands the file over as a
download.

The site is two files:

| File | What it is |
| ---- | ---------- |
| `index.html` | The page. Its heading is the words of the README's link. A player follows, with its controls, which plays the reading when its play button is pressed; the page starts no sound by itself, since a browser may refuse a page that does. Beneath the player are the caption in Sindarin and in English, and the sources of the Sindarin's words and of the voice. |
| `readme-banner-caption_sindarin-language.mp3` | The reading: the file `assets/` keeps under that name, copied. |

`npm run build-pages-site -- <folder>` builds the site in the folder
named, which it makes when it is not there. The command is
`bin/build-pages-site.js`, whose work is in `lib/pages-site.js`. The
README is the one home of the caption's words: the builder reads the
banner from `README.md` and writes what it finds into
`pages-site/index.html`, the page, which keeps a name between `{{` and
`}}` where each value goes:

| Name | The value written in its place |
| ---- | ------------------------------ |
| `{{heading}}` | The words of the link beneath the caption. |
| `{{sindarinLead}}` | The words that open the caption's second paragraph, up to their colon. |
| `{{sindarin}}` | The rest of that paragraph: the Sindarin. |
| `{{english}}` | The caption's first paragraph. |
| `{{audio}}` | The audio file's name. |

Each value is written as text: a character HTML reads as markup, such as
`<` or `&`, is written as its entity. The build stops, and writes
nothing, in three cases:

- The README's banner is not in the form the builder reads: an image with
  a title, in a paragraph of its own; then two paragraphs in italics, the
  second opening with `In Sindarin,` and introducing its Sindarin with a
  colon; then a link in a paragraph of its own.
- The page asks for a name the site has no value for, or has no place for
  one of the five values.
- The folder named holds a file that is not one of the site's two.

The tests build the site ([Tests](#tests)), so a change to the README or
to the page that would stop the build, or drop the caption's words from
the page, fails the gate before anything is deployed.

`pages.yml`, a workflow of GitHub Actions, deploys the site on every push
to `main`, and when it is run by hand:

| Job | Runs |
| --- | ---- |
| build-pages-site | Installs npm 12, then runs `npm ci` and `npm run build-pages-site -- _site`, and uploads `_site`, a folder git ignores, for Pages. It runs on the newest LTS version of Node, which the workflow names by its role, `lts/*`, so it holds no version to move. |
| deploy-pages-site | Deploys that upload to GitHub Pages, once the build job has finished. It is the one job given the rights a deploy asks for, and it is skipped on any branch but `main`. |

Two settings of the repo on GitHub go with the workflow: Pages takes its
site from a workflow, and the environment the deploy runs in,
`github-pages`, takes a deploy from `main` alone.

The Sindarin and its reading were made with
[tolkien-language-and-speech-tools](https://github.com/nottoseethesun/tolkien-language-and-speech-tools),
the owner's repo of tools for Sindarin, whose docs give the method, the
sources and what was chosen for this caption. A new Sindarin text or a new
reading is made there. This repo keeps the caption, in the README, and the
reading's audio file, in `assets/`.

---

## Known Bugs

None is known. A bug found gets a test in `test/known-bugs.test.js`,
declared with `knownBug` (`test/helpers/known-bug.js`), so the test passes
while the bug is present. The bug's fix makes its test fail; the same change
declares the test with `it`, among the tests of the code it is about.
