# pulsechain-validator-analytics — Publishing to npm

The package this repo publishes on npm's registry, the service
`npm install` takes packages from, as `pulsechain-validator-analytics`:
what it holds, how a version of it reaches the registry, and its system
test, which runs only when asked. With no clone of the repo,
`npm install --global pulsechain-validator-analytics` installs its
commands ([Install](../README.md#install)), and
`npm install pulsechain-validator-analytics`, in a project of your own,
its modules, which [`run-programmatically.md`](run-programmatically.md)
shows at work. The package is published as crypto-price-fetchers, the owner's
repo of code his projects share, is: staged by a workflow, and published
once the owner approves it.

---

## Table of Contents

- [The Package](#the-package)
  - [Its Fields](#its-fields)
  - [What It Ships](#what-it-ships)
  - [Its Dependencies](#its-dependencies)
- [The Workflow That Stages a Version](#the-workflow-that-stages-a-version)
- [The Setup on npm](#the-setup-on-npm)
- [A Release](#a-release)
- [A Version Taken Back](#a-version-taken-back)
- [The System Test of the Package](#the-system-test-of-the-package)

---

## The Package

The package holds what the repo gives a user, and leaves out what only
the repo's development uses, such as the tests, the settings of the lint
and the workflows. That is the owner's decision of 2026-12-16. It holds:

- the start file of each command line, in `bin/end-user/`, which `bin`
  names as a command: `fetch-execution-address`, the address lookup;
  `get-validator-payments`, the payments calculator; and
  `pulsechain-validator-analytics-api-keys`, the key manager of
  crypto-price-fetchers, the owner's repo of code his projects share, run
  for this project;
- each tool's code, its command line and the module that does its work,
  with its shipped defaults, its `config-example.json`, and the top
  `config-example.json`, which lists the services whose keys the key
  store keeps;
- `bin/unlock-api-keys.sh`, which a terminal sources to keep the key
  store's password;
- the docs: the files of `docs/`, and each tool's README.

A program of your own imports three of the modules: the address lookup's,
`fetch-execution-address/execution-address.js`; the payments
calculator's, `get-validator-payments/fetch-validator-payments.js`; and
the module that reads a date and time in a time zone,
`get-validator-payments/local-time.js`
([The Tools](architecture.md#the-tools)). A user's settings and keys are
no part of the package: [The User's Files](architecture.md#the-users-files)
says where they are kept, and why.

npm publishes what `npm pack` makes of the repo: an archive of the files
the package ships, with its `package.json`, which says what the package
is and what it needs. Three tests hold the package to the rules below:

- `test/npm-package.test.js` holds it to its name, its repository, its
  commands, the absence of `private`, of `main` and of any script npm
  runs as it installs or packs a package, its exports, and what
  `npm pack --dry-run` lists;
- `test/run-programmatically.test.js` holds the examples of
  [`run-programmatically.md`](run-programmatically.md) to importing only
  the subpaths its exports name, by the package's name, and runs each;
- `test/dependencies.test.js` holds it to its dependencies and its
  licence.

### Its Fields

These fields of `package.json` say what the package is, and how npm
installs it:

| Field | What it holds | Why |
| ----- | ------------- | --- |
| `name` | `pulsechain-validator-analytics`, the repo's own name, which no package on npm had. `npm view <name>` answers E404 for a name no package has. | The name is the package's address on npm, and the one `npm install` and an import take. |
| `version` | Its version, by semantic versioning, from `1.0.0`. | npm refuses a version it has published, even one since deleted, and one that waits staged; `npm stage reject` frees a staged version's number ([A Version Taken Back](#a-version-taken-back)). |
| `description`, `keywords` | What the package is, in a sentence, and the words npm's search finds it by. | npm's site shows them. |
| `repository` | The repo on GitHub: `{"type": "git", "url": "git+https://github.com/nottoseethesun/pulsechain-validator-analytics.git"}`. | npm's trust in the workflow that stages a version ([The Setup on npm](#the-setup-on-npm)) takes the repository from it when no other is named, and npm checks a version's provenance against it. |
| `license` | `Apache-2.0`, the repo's licence, as SPDX, the standard list of licences' short names, names it. | npm's site shows it. |
| `engines` | `>=24`, the oldest major version of Node the repo supports. | npm warns at an install on a Node it does not name. |
| `bin` | Each command and the start file it runs, in `bin/end-user/`, whose first line, `#!/usr/bin/env node`, has the system run it with Node. | `npm install --global` links each command into a folder on the path. The key manager's command names the project, since crypto-price-fetchers' key manager is run by several of the owner's packages, and one path holds the commands of every package a computer installs with `--global`. |
| `exports` | Each module a program imports, by a name under the package's, such as `pulsechain-validator-analytics/get-validator-payments/local-time` for `get-validator-payments/local-time.js`, and `package.json`. | Node lets a program import only those, by those names, so a file the package ships for its modules to read, such as a `config-example.json`, is no part of what a program relies on. |
| `files` | What the package ships ([What It Ships](#what-it-ships)). | Without it, npm ships every file in the repo's folder that the `.gitignore` does not ignore: the tools, the tests, the docs, and any file git does not keep yet. |

The package has no `main`, since a program imports each module by its
own name; and no `private`, a field
that makes npm refuse to publish or stage a package. Nor has it a script
npm runs as it installs or packs a package. npm runs `preinstall`,
`install` and `postinstall` as it installs a package, so installing this
one runs none of its code, and no project that installs it names it in
`allowScripts`. npm runs `prepare`, `prepack` and `postpack` each time it
packs the repo, as the workflow that stages a version does, so husky's
hook, which belongs in a working copy alone, is installed by `prelint`
instead ([Lint](engineering.md#lint)).

### What It Ships

`files` names what the package ships of the repo's own, each file by its
path, and `docs/` as a folder:

```json
"files": [
  "bin/end-user/fetch-execution-address.js",
  "bin/end-user/get-validator-payments.js",
  "bin/end-user/manage-api-keys.js",
  "bin/unlock-api-keys.sh",
  "config-example.json",
  "docs/",
  "fetch-execution-address/README.md",
  "fetch-execution-address/config-example.json",
  "fetch-execution-address/execution-address.js",
  "fetch-execution-address/fetch-execution-address.js",
  "get-validator-payments/README.md",
  "get-validator-payments/config-example.json",
  "get-validator-payments/fetch-validator-payments.js",
  "get-validator-payments/index.js",
  "get-validator-payments/local-time.js",
  "lib/own-folder.js",
  "lib/validator-ids.js",
  "tools/migration/files-left-in-clone.js"
]
```

Each tool ships with the file it reads as it runs, its shipped defaults,
the `config-example.json` beside its code, which holds every setting it
reads ([Configure](../README.md#configure)). The address lookup's
`readSettings` and the payments calculator's `readConfig` lay the user's
`config.json` over them, from the folder of the user's own files, for a
command and a program of your own alike; without it, the shipped defaults
hold. npm adds `package.json`, the README and
the licence to every package, whatever `files` says, and never ships
`.git`, `node_modules` or `package-lock.json`.

The repo's `.gitignore`, in its top folder, does not narrow what `files`
names: a folder in `files` ships every file in it, the owner's own files
that git ignores among them, such as a tool's `config.json`. So `files`
names files one by one, and a folder only where git keeps every file in
it, as it does `docs/`. `test/npm-package.test.js` fails when the
package would ship a file git does not keep, or any file but its
commands' start files, the modules it exports, the files of the repo's
own they import, the `config-example.json` files they read,
`bin/unlock-api-keys.sh` and the docs. `npm pack --dry-run` lists every
file the package would ship, and its size, and publishes nothing.

### Its Dependencies

Each dependency comes from npm's registry, by a range of its versions
([npm 12](engineering.md#npm-12)). npm installs a package's
`dependencies` for whoever installs it, and its `devDependencies` only in
its own working copy, so the code the package ships imports only what
`dependencies` names, which `test/npm-package.test.js` checks:
commander and crypto-price-fetchers, the two packages it names. An
install of the package installs crypto-price-fetchers' own dependencies
with it, and the
gate's `npm audit --omit=dev` audits them with the rest of
`dependencies` ([Security Audits](engineering.md#security-audits)).
npm applies `overrides`, the versions a project's `package.json` has npm
install in place of those a package names, only in that project, never
in a package it installs, nor in an install with `--global`. So the
package names none. A fix to a package it installs reaches a new install
when the package that names it allows the fixed version by its range,
and otherwise only by a newer version of the package that names it.
`test/run-programmatically.test.js` holds the repo to naming none, as
[Install](run-programmatically.md#install) names none.

No package the package installs has an install script, so a project that
installs it allows none in `allowScripts`;
[the system test](#the-system-test-of-the-package) checks it with
`npm install-scripts ls`.

---

## The Workflow That Stages a Version

`.github/workflows/publish.yml` runs when the owner publishes a release
on GitHub. It stages the release's version on npm, where no one can
install it until the owner approves it. Its job, `stage-on-npm`:

1. checks out the release's commit, keeping no credentials in it
   (`persist-credentials: false`);
2. sets up Node 26, the version `NODE_VERSION` names, with npm's
   registry and no cache (`package-manager-cache: false`), so the job,
   which can stage a version, runs only packages `npm ci` downloads from
   npm's registry, and never a cache another workflow could have written;
3. installs npm 12, the major version `NPM_VERSION` names;
4. stops with an error when the release's tag is not the version
   `package.json` holds;
5. ends with success, staging nothing, when npm has published the version
   already, as `npm view` finds it; `npm view` does not find a version
   that waits staged, and the job's try to stage it again fails;
6. installs the packages of the repo and of each tool with `npm ci`, as
   CI does, and runs the gate, `npm run check`
   ([The Gate](engineering.md#the-gate-npm-run-check));
7. stages the version with `npm stage publish --provenance`, so npm keeps
   its provenance, a signed statement of the repository, workflow and
   commit that built it.

The workflow holds no npm token: it is given no permission by default
(`permissions: {}`), and its job asks for two, to read the repo
(`contents: read`) and to ask GitHub for the token npm's trusted
publishing takes (`id-token: write`). The job runs in the GitHub
environment named `npm`, which npm's trust in the workflow names, so a
token GitHub gives a job outside it is refused. The job stops at 20
minutes (`timeout-minutes`), where the gate takes under two. Each action
it uses is named by its commit, with its release in a comment, as zizmor
asks of every workflow
([CI and Branch Protection](engineering.md#ci-and-branch-protection)).

---

## The Setup on npm

The owner sets the package up once, on his computer, logged in to npm,
after the change that readies it reaches `main`. npm's account must ask
for a second factor at login, which `npm stage approve` and `npm trust`
need.

1. Log in, in a browser that `npm login` opens:

   ```bash
   npm login
   ```

2. Stage the first version, 1.0.0, from a fresh clone of `main`, in a
   folder of its own, where the three installs and the gate pass, since
   `npm stage publish` packs the working copy as it stands.
   `npm stage publish` stages the version without asking for a second
   factor, and prints its id, as
   `+ pulsechain-validator-analytics@1.0.0 (staged with id <id>)`.
   `npm stage approve`, given that id, asks for the second factor and
   publishes the version. npm sets a package's trust only once the
   package exists, so its first version is staged from the computer, and
   carries no provenance, which npm records only for a version a workflow
   stages or publishes.

   ```bash
   git clone https://github.com/nottoseethesun/pulsechain-validator-analytics.git pulsechain-validator-analytics-1.0.0
   cd pulsechain-validator-analytics-1.0.0
   npm ci
   npm ci --prefix fetch-execution-address
   npm ci --prefix get-validator-payments
   npm run check
   npm stage publish
   npm stage approve <stage-id>
   ```

3. With `npm trust`, npm's command that names the workflow npm trusts to
   stage or publish a package, let `publish.yml`, run in the environment
   `npm`, stage a version, and do nothing more; then list the trust to
   check it:

   ```bash
   npm trust github pulsechain-validator-analytics --file publish.yml --repo nottoseethesun/pulsechain-validator-analytics --env npm --allow-stage-publish --yes
   npm trust list pulsechain-validator-analytics
   ```

   `--allow-stage-publish` without `--allow-publish` lets the workflow
   stage a version and never publish one, and npm keeps one trust for a
   package, so no other workflow or environment is trusted. `--yes`
   takes npm's question of whether to go on as answered.

4. On the package's page on npm's site, in its settings, under
   publishing access, choose the option that requires two-factor
   authentication and disallows tokens, which npm's documentation of
   `npm stage` calls "Require two-factor authentication and disallow
   tokens (recommended)", so no token publishes a version. Trusted
   publishing goes on working.

5. Publish the release 1.0.0 on GitHub, its tag `1.0.0`, at the commit
   the clone of step 2 staged, only once 1.0.0 is approved: `publish.yml`
   then finds 1.0.0 on npm and stages nothing. GitHub tags the newest
   commit of `main` unless the release names another, and `main` may
   have moved on since the clone was made, so the release names the
   clone's commit, which `git rev-parse HEAD` prints in its folder. With
   `gh`, GitHub's command line, run in the clone's folder, which asks for
   the release's notes:

   ```bash
   gh release create 1.0.0 --target "$(git rev-parse HEAD)" --title 1.0.0
   ```

   A release published before 1.0.0 is approved runs the gate and then
   fails, since npm trusts no workflow to stage the package until
   step 3.

A command that needs the second factor opens npm's sign-in in the
browser and waits for it, so it runs in a terminal of the owner's own:
run through a program that cannot wait, such as an agent's shell, it
stops with `EOTP`. One that asks for a one-time password instead takes
it as `--otp=<code>`, which a passkey does not give.

---

## A Release

Each version after the first reaches npm in two halves: `publish.yml`
stages it, and the owner's approval publishes it.

1. On a branch, the change raises `version` in `package.json` and
   `package-lock.json` by semantic versioning, as from `1.0.0` to
   `1.1.0` for something new, and reaches `main` by
   [the eight steps](engineering.md#the-eight-steps-to-main).
   `npm version minor --no-git-tag-version` raises both, and makes no
   commit or tag of git's.
2. The owner publishes a release on GitHub whose tag is that version,
   with no `v`, such as `1.1.0`.
3. `publish.yml` stages the version, after the gate passes on the
   release's commit. The gate's audits there read the advisories known
   that day, so one published since the commit reached `main` fails the
   job, which then stages nothing. Running the job again helps only when
   the failure has passed, such as an outage of npm's registry. Otherwise
   the fix reaches `main` by the eight steps and goes out as the next
   version, by a new release, since the failed release's tag names the
   commit without the fix.
4. The owner approves it, logged in to npm, by the id `npm stage list`
   gives:

   ```bash
   npm stage list pulsechain-validator-analytics
   npm stage approve <stage-id>
   ```

5. `npm view pulsechain-validator-analytics version` prints the new
   version, and the package's page on npm's site shows its provenance.

---

## A Version Taken Back

`npm deprecate pulsechain-validator-analytics@<version> "<why>"` marks a
version as one not to use: npm shows the message at each install of it,
and still installs it. `npm unpublish pulsechain-validator-analytics@<version>`
deletes the version, within the limits of npm's policy on taking
versions back; its number is never used again. npm deletes a package's
only version, as 1.0.0 is until the next is published, only with
`--force`, which deletes the package, and a package whose every version
is deleted takes no new one for 24 hours. A fix is published as
a new version, and the faulty one deprecated. A version that waits staged
is never installed: `npm stage reject <stage-id>`, which asks for the
second factor, deletes it, and frees its number.

---

## The System Test of the Package

`test/system/lxd-package.test.js` tests the package as a project that
takes it would install it, on a computer that has never run the repo. It
runs in system containers of LXD, Canonical's manager of containers and
virtual machines on Linux: each a fresh Ubuntu 24.04, with files, users
and a network of its own, that runs on this computer's Linux kernel, and
never a virtual machine, which boots a kernel of its own. The owner's
rule: the test runs in the lightweight container alone, and checks,
after each launch, that LXD gives the instance's type as `container`.
In the first, it:

1. installs Node, after libatomic1, a library Node 26's build for Linux
   needs and Ubuntu's image lacks, and npm 12, the major version
   `NPM_VERSION` names in `ci.yml`;
2. copies in the working copy's files, every file git keeps and every new
   one it does not ignore, runs the three installs, and runs the gate;
3. packs the package and installs the archive in a new project, by the
   steps of [Install](run-programmatically.md#install), where every
   package must come from npm's registry, none
   may have an install script waiting on its review, `npm audit` may
   report none at high severity, and each module the package exports, as
   its own `package.json` names them, must import by the package's name
   and work, with no request outside the
   container: the address lookup reads the address withdrawal credentials
   name, the reading of a time zone gives the moment New York's clocks
   show the first second of 2026, and the payments calculator reads the
   beacon api of the settings the package ships beside its code. Each
   install is held to what it ships itself, never to the working copy,
   whose next version may export more or ship other settings; the gate's
   `test/npm-package.test.js` makes the same check of the repo itself,
   linked as the package in a project's `node_modules`;
4. installs the archive with `npm install --global`, as the container's
   user, whose npm keeps what it installs with `--global` in
   `~/.npm-global`, with its folder of commands on the path, and checks
   each command the installed package's `bin` names, run by its name in
   the user's home: each answers `--help`; the address lookup, once the
   user's own `config.json` in
   `~/.config/pulsechain-validator-analytics/fetch-execution-address/`
   names a beacon api, shows that api as its default; and the key
   manager's help names its own command and the `config.json` in
   `~/.config/pulsechain-validator-analytics/`, and no `npm run`; and
   `bin/unlock-api-keys.sh`, sourced by bash from the installed
   package's folder, answers `--help`;
5. deletes the container, also when a test fails.

In a second fresh container, a new project takes the same steps, its
`npm install pulsechain-validator-analytics` installing the version npm's
registry gives as `latest`, and the test checks it as in step 3; then
`npm install --global pulsechain-validator-analytics` installs that
version's commands, which the test checks as in step 4.
While npm's registry has no version of the package, that half prints a
line that says so, and is skipped.

The owner's rule: the system test runs only when he asks for it, and
never in the gate. It asks services outside the computer, as no test of
the gate does: Ubuntu's image and packages; the newest release of the
major version of the Node that runs the test, from nodejs.org's list of
releases, taken from the downloads of nvm, the Node version manager, when
nvm has made one; the packages from npm's registry; and what the gate
downloads. And it takes many minutes, so each of its steps has a limit
longer than the minute each test of the gate has. `npm test`,
`npm run test:coverage` and so `npm run check` run the test files in
`test/` alone, and `test/system/` lies outside their pattern. It runs
with

```bash
npm run test:lxd
```

Run it before staging the first version, and before a release that
changes the files the package ships, its dependencies, or the versions of
Node and npm the repo is built with. It runs only where LXD can run a
container: on Linux, with LXD installed and set up (`lxd init`), for a
user LXD lets run containers, such as one in the group `lxd`. Elsewhere,
it prints a line that says why it does not run, and is skipped. Its steps
are crypto-price-fetchers' (`crypto-price-fetchers/lib/lxd-system-test`),
which crypto-price-fetchers' own system test runs too.

Its containers are named `pulsechain-validator-analytics-test-<pid>` and
`pulsechain-validator-analytics-registry-test-<pid>`, by the id of the
test's process. A run stopped by hand can leave one running: `lxc list`
shows it, and `lxc delete --force <name>` deletes it.
