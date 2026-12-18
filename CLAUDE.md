# pulsechain-validator-analytics — notes for Claude

## Conventions

Follow the coding standards of LP Ranger, the owner's bot that manages his
9mm V3 liquidity positions: its `CLAUDE.md` and everything under
`docs/claude/`, in [nottoseethesun/lp-ranger](https://github.com/nottoseethesun/lp-ranger)
or its local clone, which is at `~/code/lp-ranger-project/lp-ranger/` on the
owner's development computer and at `~/code/lp-ranger/github-repo/lp-ranger/`
on his staging computer. Read them, and never change anything in LP Ranger.

The repo's programs run on Node, the program that runs JavaScript outside a
browser; npm, Node's package manager, installs their packages and runs the
commands `package.json` names; git, the version-control program, keeps the
repo's history, on GitHub, the website that hosts it.

Work in this repo, never in a copy of it. Code written to check something goes
into the tests, so that later sessions reuse it instead of writing it again.

A question about PulseChain that one json-rpc request answers, and that
none of this repo's tools asks, such as one transaction's receipt, a block's
time, a trace or a contract call at a past block, goes through
pulsechain-analytics' rpc call, `pca-rpc-call` installed from npm or
`npm run rpc-call` in its clone, which sends only methods that only read,
never through a script written for the occasion (the owner's rule;
[The Rpc Call](https://github.com/nottoseethesun/pulsechain-analytics/blob/main/docs/architecture.md#the-rpc-call)).

**Never show any character of an api key once it is entered**: not in a
reply, a log line, an error message, a test's output, or a listing.

## The tools

The repo has two tools. `fetch-execution-address/` finds the execution
address each validator's withdrawal credentials name, and
`get-validator-payments/` works out the PLS paid to validators over a period
of time, by address. Each is a package of its own, with its own
`package.json`: a command line, declared with commander, the package that
reads a command line's options, beside the module that does its work, which
the tests run directly. `lib/validator-ids.js` checks the validators both
take. Each tool's settings are its shipped defaults, with the user's
`config.json` laid over them, from the folder of the user's own files
([Where things are](#where-things-are)): the payments calculator's
command line reads them and hands them to the calculator, and the address
lookup's reads them for `--beacon-url`'s default; no module reads
anything as it loads.

## Where things are

The programs a reader runs from a terminal are in `bin/`. Those only an
end user normally runs are in `bin/end-user/`, the owner's rule: a start
file for each tool, `fetch-execution-address.js` and
`get-validator-payments.js`, which loads the tool's package, and the key
manager. Any other program goes anywhere under `bin/` but there: `bin/`
itself holds `unlock-api-keys.sh`, which a terminal sources rather than
runs. Each tool's code and packages stay in
its own folder. Code that serves only a one-time migration, such as the
move of a clone's files of the user's, is in `tools/migration/`, never
in `lib/`, whose code lasts (the owner's rule of 2026-12-16). A user's
settings and keys are in the folder of the user's
own files, `pulsechain-validator-analytics/` in `~/.config`, or in the
folder `XDG_CONFIG_HOME` names by its full path, for a clone and an
installed package alike, never in the repo's or the package's folders
(the owner's rule of 2026-12-16); `lib/own-folder.js` names its files,
and [The User's Files](docs/architecture.md#the-users-files) says how.

## Settings

No setting's default is written in a tool's code, the owner's rule: each
tool reads its `config-example.json` as its shipped defaults, which must
hold every setting it reads, and lays the user's `config.json` over them,
so a missing `config.json` gives the shipped defaults. Before the payments
calculator takes a setting, `readConfig` checks each file against its
JSON Schema, `SETTINGS_SCHEMA` in
`get-validator-payments/fetch-validator-payments.js`, a description in JSON
of the keys the file may hold and the kind of value each takes, with
crypto-price-fetchers' shared reader of settings files
(`crypto-price-fetchers/lib/settings-file`), which every tool of the
owner's projects reads its settings with, keeping no copy of its steps
(the owner's rule), and its kinds of value
(`crypto-price-fetchers/lib/settings-schema`), as LP Ranger checks its
settings: Ajv, an npm package that checks JSON against a schema, on draft
2020-12, strict. The address lookup checks its files the same way, against
`SETTINGS_SCHEMA` in `fetch-execution-address/execution-address.js`. A
file that is not JSON, a key the schema does not name, a value of the
wrong kind, or a setting the shipped defaults leave out stops the run,
with every problem listed, one line each; a value is refused, never
corrected. A schema names only the keys its tool reads; a key is added to
one with the owner's go-ahead. The top `config-example.json` holds only
`apiKeys`, which the key store checks as it reads it, with the
user's `config.json` in the folder of the user's own files laid over it.
Each `config-example.json` is in the repo, which git keeps and never
ignores, and ships in the package; the `.gitignore` names a `config.json`
beside each, so no file of a user's of that name in the repo's folders is
committed. The owner's rule is that no `config.json` is committed, which
crypto-price-fetchers' `configExampleProblems`, in
`test/repo-checks.test.js`, holds the repo to. No test reads the owner's
files: a run of a tool is given a folder of the user's own files of the
tests' own, in `XDG_CONFIG_HOME`, whose `config.json` files are handed to
it empty through crypto-price-fetchers' preload of stand-in settings
(`crypto-price-fetchers/lib/stand-in-settings`), or written there by a
test.

## Keys

The tools send no api key today. Should they come to, the key is kept as the
key store of crypto-price-fetchers, the owner's repo of code his projects
share, which this repo installs (below), keeps keys
(`crypto-price-fetchers/api-key-store`): the service is listed under
`apiKeys` in the top `config-example.json`, the command
`pulsechain-validator-analytics-api-keys`, or `npm run api-keys` in a
clone, runs the manager (`bin/end-user/manage-api-keys.js`), which keeps
the keys in `api-keys.json` in the folder of the user's own files, and
`source ./bin/unlock-api-keys.sh`, a script in `bin/`, keeps the password
for a terminal.
`bin/unlock-api-keys.sh` is a copy of crypto-price-fetchers', which a
test holds it to; a change to it is made there. A key is never a setting in a file git keeps, nor a command-line
argument.

## crypto-price-fetchers

The top `package.json` and each tool's install crypto-price-fetchers from
npm, by the same range of its versions in all three; each
`package-lock.json` keeps the version installed, and
[crypto-price-fetchers](docs/architecture.md#crypto-price-fetchers) says
how a newer one is taken. No dependency comes from git or a url, which
npm 12 refuses (the owner's rule); `test/dependencies.test.js` holds the
repo to both. The tools use its
helpers for a day, an url, a closed pipe, a time limit on each request, an
address's EIP-55 form, the folder of the user's own files, the check of
`config.json` against its schema and an amount's exact decimal text,
and the tests its checks of each command line's help and of the repo's
tracked files (`test/repo-checks.test.js`).

## Docs

`docs/architecture.md` says how the tools work, `docs/engineering.md`
covers the files, the gates, the tests and CI (the gates, run by GitHub
Actions on each pull request and each push to `main`),
`docs/project-commands.md` lists every command, those npm runs and those
run with `node` or `source`, as LP Ranger's `docs/` does,
`docs/publish-to-npm.md` says what the package on npm holds and how a
version reaches npm, and `docs/run-programmatically.md` shows the
package's use from a program. A change keeps them true.

Every doc passes the owner's documentation audit: it tells no story of an
old bug, leads every topic and sub-topic with the context it needs,
introduces each tool once, keeps each fact in one home, explains with
facts rather than adjectives, and leaves out no step in the logic of an
explanation.

A tool is anything a reader runs or a program uses: an `npm run` command, a
bin, a script, a package or an outside service. Its introduction starts
from the big picture, gives a few words of context or a scenario where the
tool is used, says which codebase it comes from, and says what it does in
precise words. A basic tool or term, such as git, npm, Node or an outside
service, is introduced only in `docs/glossary.md`, and a part of this repo
in its home doc. A command line's help, or a help page a user sees alone,
introduces what its reader needs in a few words.

Each fact lives in one text, its home, and the other texts link to its
heading. The three docs above are the homes of what they cover. The README
is the home of a user's steps; `docs/glossary.md`, of tools and terms,
which only the README links (the owner's rule); and a topic's own doc,
where the repo has one, of that topic. This file is the
home of rules, with links to the docs that hold their facts, and states no
fact a doc holds.

An audit, one round of checking the repo's texts against the documentation
audit, is led by the code. It looks first for code bugs, each of which
gets a known-bug test ([Known bugs](#known-bugs)). It reports a text only
for a wrong fact, a missing turning point (a condition that changes the
outcome), or a passage that would mislead. It leaves wording alone unless
the owner asks for an English audit.

The fresh-reader loop is for big rewrites. In it, fresh readers, agents
that know nothing of the repo but their brief, check a text one after
another until one reports no significant issue. The loop checks a new doc,
a rewrite of a whole section or more, or an audit report that rewrites
text at that scale. A report of code fixes with tests, and of short
corrections of facts, skips it: the editor, whoever runs the audit, checks
each finding, makes the fixes with their tests, and runs the gate,
`npm run check`.

crypto-price-fetchers' `docs/claude/CLAUDE-DOC-AUDIT.md`
([on GitHub](https://github.com/nottoseethesun/crypto-price-fetchers/blob/main/docs/claude/CLAUDE-DOC-AUDIT.md))
gives the audit in full: each rule with examples, how to check a doc
and its JSDoc against the code, how to write a fix, and the fresh-reader
loop with its briefs.

## Command lines

Every command line in this repo answers `--help`, and `-h`, with all it
takes and how to use it: each option and argument with what it does, then
examples of its common uses, each a full command and what it does, and its
exit codes. An npm target that runs one passes the flag through, as
`npm run <target> -- --help`. Each is declared with commander, the package
that parses command lines, so the options its help lists come from the
declaration the program parses; the examples and exit codes go in the
help's closing text (`addHelpText("after", …)`). Each option's value is
checked as commander parses it, with `InvalidArgumentError`, so a mistake
names its option before anything is asked: the day of a date and time
with crypto-price-fetchers' `dayStartSeconds`
(`crypto-price-fetchers/lib/calendar-day`), which refuses a day the
calendar does not have, and an url with its `isHttpUrl`
(`crypto-price-fetchers/lib/http-url`). Each entry point calls its
`endQuietlyWhenOutputCloses` (`crypto-price-fetchers/lib/closed-output`)
before it starts, so a command line whose output is piped into a program
that stops reading, such as `head`, ends with its exit code and no stack
trace; the help test checks it of each command line. `bin/unlock-api-keys.sh`, the copy of crypto-price-fetchers' script that a terminal sources, is the one command line not in JavaScript: the help it answers is written in it, a reader of that help that stops reading ends it quietly, it ignores any argument but `-h` and `--help`, since a sourced script sees its caller's arguments, and the help test runs it with bash; `docs/engineering.md` gives the steps that check it in zsh, by hand, since the automated tests rely on Node and on programs every computer they run on has, bash, git and the programs a shell script calls, such as cat, and zsh is not on every such computer. No README names `bin/unlock-api-keys.sh`, the owner's rule: `docs/engineering.md` describes it, once.
`docs/project-commands.md` lists every npm target, including those
that run other tools, such as `lint` and `check`, and every command line
run with `node`, each with its flags and an example. LP Ranger's rules do not yet ask for the examples; this repo does.

## Gates and CI

`npm run check` is the one gate, LP Ranger's: the lint (ESLint, which checks
JavaScript against rules, here LP Ranger's and crypto-price-fetchers'
`no-or-default`, which refuses a default made with `||`; markdownlint, which checks the
form of Markdown files; Prettier, which formats code; actionlint, which
checks the GitHub Actions workflow files, run from its official release by
crypto-price-fetchers' bin `run-actionlint`, which refuses an archive whose
SHA-256 differs from the one it pins; zizmor, which checks the workflows
for security problems and fails on a finding of high severity, run from
its official release by crypto-price-fetchers' bin `run-zizmor`, which
refuses an archive the same way; and knip, which finds files nothing
uses), the tests with at least 80% of lines covered and a minute's time limit on each (`--test-timeout=60000`), and the security
audits (npm audit, npm's check of the installed packages against known
vulnerabilities, for the three packages, with `run-actionlint --check` and
`run-zizmor --check`, which check every archive of those releases; the security lint in
`eslint-security.config.js` with crypto-price-fetchers' `no-secret-logging`,
a rule that refuses printing a name that may hold a secret; and secretlint,
which looks for keys and credentials in files). It must pass before a commit
and a push; husky, the package that runs scripts at git's hooks, runs
`npm run lint` before each commit. CI runs `npm run check` on both supported
versions of Node (below), in `ci.yml`, each run stopped at 20 minutes (`timeout-minutes`), and each audit as a job of its own
(`security-audit.yml`), after installing the three packages. The repo is
built with npm 12, which each of those jobs installs over the npm its
Node bundles, and a dependency's install script runs only when
`allowScripts` names it ([npm 12](docs/engineering.md#npm-12)). `main` is
protected: those five checks must pass on a pull request, never squashed,
and no branch is deleted. A change reaches `main` by
[the eight steps](docs/engineering.md#the-eight-steps-to-main), LP
Ranger's, copied with this repo's gate and checks; when LP Ranger's
`docs/claude/CLAUDE-CI.md` changes, the copy is brought up to date by
hand.

## Supported versions of Node

The repo supports two major versions of Node: the newest LTS (long-term
support) version, today 26, and the version two majors before it, today 24.
Every tool, every test and every npm command, each a target a `package.json`
names (`docs/project-commands.md` lists them), runs on both. `engines` in
`package.json` names only the oldest supported major as a minimum, `>=24`,
raised to a minor version, such as `>=24.15`, only when the code needs what
that version added; no file pins or requires one exact version of Node.

CI runs the gate on each, as two checks named for their roles, never for
their versions: `check-latest-nodejs-lts` and
`check-oldest-nodejs-supported`, in `ci.yml`. Moving to newer versions
changes the two `node-version` values there, `NODE_VERSION` in
`security-audit.yml` and `publish.yml`, `engines` and the docs, but never
a check's or a file's name, so `main`'s required checks stay as they are.

## The Package on npm

The repo is published on npm as `pulsechain-validator-analytics`, with
everything it gives a user (the owner's decision of 2026-12-16): each
program of `bin/end-user/` as a command (`bin`), `fetch-execution-address`,
`get-validator-payments` and `pulsechain-validator-analytics-api-keys`,
the key manager's named for the project, since several of the owner's
packages give crypto-price-fetchers' key manager and one path holds them
all; the modules a program imports by the subpaths `exports` names, the
address lookup's, the payments calculator's and the reading of a date and
time in a time zone; `bin/unlock-api-keys.sh`; and the docs. What only
the repo's development uses, such as the tests, the settings of the lint
and the workflows, stays out. `docs/publish-to-npm.md` holds the facts;
the rules:

- `files` names the files the package ships one by one, and a folder
  only where git keeps every file in it, since the `.gitignore` does not
  narrow `files`, so no file of the owner's ships;
  `test/npm-package.test.js` holds the package to it.
- The code the package ships imports only what the top `dependencies`
  names.
- `package.json` has no `preinstall`, `install`, `postinstall`,
  `prepare`, `prepack` or `postpack` script; `prelint` installs husky's
  hook.
- A version reaches npm only by
  [A Release](docs/publish-to-npm.md#a-release): `publish.yml` stages it
  for a release whose tag is the version, and the owner approves it with
  his second factor. The first, 1.0.0, he stages from his own computer
  ([The Setup on npm](docs/publish-to-npm.md#the-setup-on-npm)).
- The system test of the package, `test/system/lxd-package.test.js`,
  asks services outside the computer and takes many minutes, so it runs
  only when the owner asks for it, with `npm run test:lxd`, and never in
  the gate (the owner's rule of 2026-12-15). It runs in LXD's lightweight
  system containers, never its virtual machines, and checks so after each
  launch (the owner's rule of 2026-12-16).

## Tests

The tests are in `test/`, on Node's own test runner, and ask nothing outside
the computer: the tools run against a stand-in beacon node, the consensus
layer's api, and rpc endpoint, the execution layer's json-rpc api, served
locally (`test/helpers/stand-in-pulsechain.js`); the one test that asks
services outside it, the system test of the package in `test/system/`,
runs only when asked ([The Package on npm](#the-package-on-npm)).
`docs/engineering.md` lists them.

```bash
npm ci
npm ci --prefix fetch-execution-address
npm ci --prefix get-validator-payments
npm run check
```

## Known bugs

None is known. When one is found, it gets a test in
`test/known-bugs.test.js`, declared with `knownBug`
(`test/helpers/known-bug.js`), so the test passes while the bug is present.
The bug's fix makes its test fail; declare that test with `it` instead, in
the same change, among the tests of the code it is about.
