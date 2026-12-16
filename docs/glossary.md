# Glossary

The tools and terms that pulsechain-validator-analytics' docs and comments
use without introducing them: each is said once, here. A help, which a user reads apart from the
docs, introduces in a few words what its reader needs. A part of this repo,
such as the payments calculator or its settings, is introduced in the doc
that is its home: the [README](../README.md) for a user's steps,
[`architecture.md`](architecture.md) for how the tools work, and
[`engineering.md`](engineering.md) for the files, the gate, the tests and
CI.

## Table of Contents

- [Programs and Platforms](#programs-and-platforms)
- [Packages the Code Uses](#packages-the-code-uses)
- [Services the Tools Ask](#services-the-tools-ask)
- [Terms](#terms)

## Programs and Platforms

- **Node** (Node.js): an outside party's program that runs JavaScript
  outside a browser. Every tool here runs on it, on the two major versions
  [CI](engineering.md#ci-and-branch-protection) runs the gate on, and the
  tests run on its own test runner, `node --test`.
- **LTS** (long-term support): Node's name for the even-numbered major
  versions it keeps fixing longest, which a project is meant to run on.
- **npm**: Node's package manager. It installs the packages a
  `package.json` names, at the versions its lockfile, `package-lock.json`,
  records, and runs the commands it names, each an npm target, as
  `npm run <target>`; `npm run check` is the gate
  ([The Gate](engineering.md#the-gate-npm-run-check)). A package's
  **install script** is a script npm runs as it installs the package,
  which npm 12 runs only when `allowScripts` names it
  ([npm 12](engineering.md#npm-12)). **npm audit**: npm's check of the
  installed packages against the known vulnerabilities the **npm
  registry**, the service npm installs packages from, lists, each an
  **advisory**, named by its id in GitHub's database of them, which
  starts with GHSA.
- **Publishing to npm**: putting a version of a package on the npm
  registry, for others to install. **Staged publishing** puts the
  version there unseen until a maintainer of the package approves it
  with a second factor ([Terms](#terms)). **Trusted publishing** lets a
  GitHub Actions workflow publish or stage a version with a short-lived
  token GitHub gives the run, in place of a token stored with the repo:
  npm takes it because the package's settings on npm trust that
  workflow. **Provenance** is npm's signed, public record of the
  repository, the workflow and the commit a version was built from.
  [`publish-to-npm.md`](publish-to-npm.md) gives this repo's steps.
- **git**: an outside party's version-control program. A commit records a
  change, a branch is a line of commits, and a push sends commits to
  GitHub. A hook is a point at which git runs a script, such as before a
  commit.
- **GitHub**: the website that hosts the repo. A pull request asks to
  merge a branch into the main branch, `main`. **GitHub Actions** runs the
  repo's workflows, the files in `.github/workflows/`; **CI** is the one
  that runs the gate on each pull request and each push to `main`.
  **GitHub Pages** serves the files a repo's workflow uploads as a
  website, the repo's site: here, the page that plays the Sindarin of the
  README's caption ([The Listening Page](engineering.md#the-listening-page)).
  A **release** is GitHub's page for a tag, a name git gives a commit,
  with its notes, and publishing one can start a workflow. An
  **environment** is a name a workflow's job runs in, which a service
  such as npm can require of a job before it trusts it.
- **A shell**: the program that reads the commands typed in a terminal.
  **bash** is the one most Linux computers come with; **zsh** is macOS's
  default, which other computers may lack. An **environment variable** is
  a named value that a shell, or any program, passes to the programs it
  starts, which they can read. **`PATH`**, the path, is the one that lists
  the folders a shell looks in for a command typed by its name;
  `npm install --global` links a package's commands into npm's own folder
  of commands, which an install of Node puts on the path.
  **`XDG_CONFIG_HOME`** is the one that names the folder of a user's
  settings files, as the XDG Base Directory Specification, a standard of
  freedesktop.org, sets out; when it is unset, or names no folder by its
  full path, that folder is `~/.config`, in the home folder.
- **actionlint**: rhysd's program that checks GitHub Actions' workflow
  files. **zizmor**: zizmorcore's program that checks the workflows for
  security problems, each with a severity: informational, low, medium or
  high. Each is published as one archive for each system, and the lint
  runs its official release, never a package that wraps it
  ([Lint](engineering.md#lint)).
- **LXD**: the manager of system containers and virtual machines on
  Linux made by Canonical, the company that publishes Ubuntu, a
  distribution of Linux. A system container runs a whole Linux, launched
  from an image such as Ubuntu's, apart from the computer that runs it
  but on its kernel; a virtual machine boots a kernel of its own. `lxc`
  is LXD's command line, and `lxd init` sets LXD up. The system test of the package runs in its containers
  ([The System Test of the Package](publish-to-npm.md#the-system-test-of-the-package)).
- **nvm**: the Node version manager, which installs versions of Node
  side by side and keeps the archives it downloads.

## Packages the Code Uses

Each is an npm package: crypto-price-fetchers is the owner's, and each
of the others an outside party's.

- **crypto-price-fetchers**: the owner's repo of code his projects share,
  which this repo installs from npm
  ([crypto-price-fetchers](architecture.md#crypto-price-fetchers) says what
  the tools take from it, and how a newer version is taken).
- **commander**: parses command lines; each command line here in
  JavaScript is declared with it, so the options its help lists come from
  the declaration the program parses.
- **Ajv**: checks JSON against a JSON Schema ([Terms](#terms)).
- **ESLint**: checks JavaScript against rules. **Prettier**: formats
  code. **markdownlint**: checks the form of Markdown files. **knip**:
  finds files nothing uses. **secretlint**: looks for keys and credentials
  in files. **husky**: runs scripts at git's hooks.

## Services the Tools Ask

- **PulseChain's own beacon api and rpc endpoint** ([Terms](#terms)), on
  its domain, `pulsechain.com`: the public ones the shipped settings name.
  [RPC Endpoints](../README.md#rpc-endpoints) lists others.

## Terms

- **PulseChain**: a blockchain built from Ethereum's code, which runs
  Ethereum's virtual machine, an **EVM** chain. **PLS** is its coin. A
  **gwei** is a billionth of a PLS, the unit the beacon chain gives
  amounts in, and a **wei** a billionth of a gwei, the unit of the
  execution layer's fees.
- **Consensus layer**: the chain's proof-of-stake side, the **beacon
  chain**, on which validators stake PLS and take turns to propose
  blocks. Its **finalized** state is its state as of the last block that
  validators holding at least two-thirds of the stake have voted to keep
  for good. **Execution layer**: the side that runs transactions.
- **Validator**: a stake of 32,000,000 PLS on the consensus layer, with
  the program that runs it, its **validator client**, which proposes
  blocks and votes on others'.
  The beacon chain knows each validator by its **public key**, `0x` and 96
  hex digits, and by its **index**, the number it gave the validator.
- **Slot**: the beacon chain's turn for a block, 10 seconds on PulseChain,
  in which one validator, the **proposer**, may propose a block; a slot
  with no block is empty. An **epoch** is 32 slots. **Genesis** is the
  moment the beacon chain's first slot began.
- **Withdrawal**: a payment from a validator's balance on the consensus
  layer to the address its **withdrawal credentials** name: the address
  of the execution layer in their last 20 bytes, its **execution
  address**, when they are of the 0x01 or 0x02 kind. A **partial
  withdrawal** pays what the balance holds above the stake; a **full
  exit** pays the whole balance, once the validator has exited, from its
  **withdrawable epoch** on
  ([The Payments Calculator](architecture.md#the-payments-calculator)).
- **Tip**: what a transaction pays the block's **fee recipient**, the
  address its proposer's validator client names, on top of the block's
  **base fee**, from the **priority fee** it offers for each unit of gas
  ([The Payments Calculator](architecture.md#the-payments-calculator) says
  how).
- **Gas**: the measure of the work a transaction asks of the execution
  layer. For each unit of gas it uses, a transaction pays the block's base
  fee and its tip, together at most its **fee cap**; a **legacy
  transaction**, of the older kind, names one **gas price** in place of a
  fee cap and a priority fee. A transaction's **receipt** is the execution
  layer's record of it once it is in a block, the gas it used among the
  rest.
- **Beacon node**: a program that runs the consensus layer; its **beacon
  api** is the api over the web the tools ask. **Rpc endpoint**: the
  address of an execution-layer node's api, which answers in
  **json-rpc**, a format for calling a program's methods over the web in
  JSON.
- **Full node**: an execution-layer node that checks every block itself
  and keeps the chain's blocks, with their receipts. **Chain id**: the
  number that names an EVM chain, which a transaction is signed with, so
  that no other chain takes it. **Block explorer**: a website that shows
  anyone a chain's blocks, transactions and addresses.
- **EIP-55**: the form of an EVM address in which the mix of capital and
  small letters is a checksum of it.
- **UTC** (Coordinated Universal Time): the world's time standard, which
  keeps no daylight saving time. A **time zone**'s clocks run at an
  **offset** from UTC, such as five hours behind it. **Daylight saving
  time** moves a zone's clocks forward an hour for part of the year: they
  skip an hour as they go forward, and show one twice as they go back.
- **The tz database**: the list of the world's time zones and of every
  change of their clocks, which computers share. It names most zones by a
  region and a city, such as America/New_York, and Node carries a copy of
  it, its **time zone database**.
- **JSON**: a text format for data. **JSON Schema**: a standard
  description, in JSON, of the keys a JSON file may hold and the kind of
  value each takes.
- **Api key**: the secret a service gives its customer, sent with each
  request. No character of one is ever shown.
- **Http status**: the number that opens a service's answer to a web
  request and says how the request went: 200 when it went well, 404 when
  the service has nothing at that address, 429 when it refuses the
  request as one too many, and 500 or above when the service failed.
- **SHA-256**: a function that gives a fingerprint of a file's contents,
  64 hexadecimal digits long, which any change to the file changes.
- **Second factor**, of two-factor authentication (2FA): a proof, besides
  the password, that a service asks for at a login or before an action
  it guards, such as npm's approval of a staged version: a code from an
  app, or a touch of a security key.
- **Semantic versioning**: numbering a package's versions with three
  numbers, such as 1.0.0, of which the first rises for a change that
  breaks what uses the package, the second for something new, and the
  third for a fix.
- **LP Ranger**: the owner's bot that manages his liquidity positions on
  **9mm**, a decentralized exchange on PulseChain; its rules are the
  coding standards of his projects.
