# PulseChain Validator Analytics

![Elrond stands on a moonlit stone balcony of an Elven fortress, beneath a tree in violet blossom. A silver circlet rests on his long dark hair, and he wears flowing robes in deep blues, purples, and magentas. He holds his hands open as a continuous stream of luminous digital data—glowing lines, hexagons, charts, and symbols in cyan, blue, purple, and magenta—flows through them under a bright full moon, with waterfalls and ornate Elven architecture visible behind him. The picture recalls a scene in J. R. R. Tolkien's The Hobbit (1937), chapter 3, "A Short Rest": at Rivendell on midsummer's eve, Elrond holds Thrór's Map up to a crescent moon and reads the moon-letters on it, runes that show only when the moon shines behind them. In the picture the moon is full, and the runes are PulseChain's data. In Sindarin, the language of Elrond's house, built from the words Tolkien left and a few made after his: Elrond bo i dalan 'ondren nan ost edhellen, vi galad Ithil, nu 'aladh na lûth garalluin. Rî gelebrin bo i finnel vorn dîn, ar luin, caralluin ar caran i goll hiriol dîn. Trî i chem dîn siria ui sîr na thîw calad elu, luin, caralluin ar caran, nu Ithil bant: lîr, enethil ar tîw. Adel Elrond lenthir ar beraid vain in Edhil. I em sui i narn nelui, "Post Thent", vi "I Berian" Tolkien (1937): mi Imladris, erin aduial enedh laer, Elrond ortha deithad Thrór na gúron ar henna i thîw Ithil, cirth i chenir ero ir síla Ithil adel hain. Sí Ithil pant, ar i chirth tîw PulseChain.](./assets/images/elrond-validates_1280-640.jpeg "PulseChain Validator Analytics")

*Elrond stands on a moonlit stone balcony of an Elven fortress, beneath a tree in violet blossom. A silver circlet rests on his long dark hair, and he wears flowing robes in deep blues, purples, and magentas. He holds his hands open as a continuous stream of luminous digital data—glowing lines, hexagons, charts, and symbols in cyan, blue, purple, and magenta—flows through them under a bright full moon, with waterfalls and ornate Elven architecture visible behind him. The picture recalls a scene in J. R. R. Tolkien's The Hobbit (1937), chapter 3, "A Short Rest": at Rivendell on midsummer's eve, Elrond holds Thrór's Map up to a crescent moon and reads the moon-letters on it, runes that show only when the moon shines behind them. In the picture the moon is full, and the runes are PulseChain's data.*

*In Sindarin, the language of Elrond's house, built from the words Tolkien left and a few made after his: Elrond bo i dalan 'ondren nan ost edhellen, vi galad Ithil, nu 'aladh na lûth garalluin. Rî gelebrin bo i finnel vorn dîn, ar luin, caralluin ar caran i goll hiriol dîn. Trî i chem dîn siria ui sîr na thîw calad elu, luin, caralluin ar caran, nu Ithil bant: lîr, enethil ar tîw. Adel Elrond lenthir ar beraid vain in Edhil. I em sui i narn nelui, "Post Thent", vi "I Berian" Tolkien (1937): mi Imladris, erin aduial enedh laer, Elrond ortha deithad Thrór na gúron ar henna i thîw Ithil, cirth i chenir ero ir síla Ithil adel hain. Sí Ithil pant, ar i chirth tîw PulseChain.*

[Listen to the caption in Sindarin, the language of Elrond's house](https://nottoseethesun.github.io/pulsechain-validator-analytics/)

[![Lint (JS+MD)](https://img.shields.io/github/actions/workflow/status/nottoseethesun/pulsechain-validator-analytics/ci.yml?branch=main&label=lint)](https://github.com/nottoseethesun/pulsechain-validator-analytics/actions/workflows/ci.yml)
[![Tests (Node 24/26)](https://img.shields.io/github/actions/workflow/status/nottoseethesun/pulsechain-validator-analytics/ci.yml?branch=main&label=tests)](https://github.com/nottoseethesun/pulsechain-validator-analytics/actions/workflows/ci.yml)
[![Security Audit](https://img.shields.io/github/actions/workflow/status/nottoseethesun/pulsechain-validator-analytics/security-audit.yml?branch=main&label=security)](https://github.com/nottoseethesun/pulsechain-validator-analytics/actions/workflows/security-audit.yml)

## Overview

Tools that answer two questions about PulseChain validators: which address
a validator's withdrawals go to, and how much PLS, PulseChain's coin,
validators were paid over a period of time, by address.

- The address lookup, `fetch-execution-address/`, finds the execution
  address a validator's withdrawal credentials name, the address its
  withdrawals are paid to.
- The payments calculator, `get-validator-payments/`, works out the PLS
  paid to validators over a period of time, by address: their withdrawals on
  the consensus layer, the chain's proof-of-stake side, less the stake a
  full exit returns, and the tips of the blocks they proposed on the
  execution layer, the side that runs transactions.

The repo is also a package on npm, `pulsechain-validator-analytics`,
which installs the tools as commands ([Install](#install)) and gives a
program of your own the modules that do their work
([Run Programmatically](#run-programmatically)).

The tools run on Node, the program that runs JavaScript outside a
browser. They ask a beacon node, which answers for the consensus layer,
and an rpc endpoint, which answers for the execution layer's blocks and
transactions through json-rpc, a format for calling a program's methods
over the web in JSON: by default, the public ones on PulseChain's own
domain. The tools and terms this README names without introducing them,
such as EIP-55, slots, UTC and gwei, are in
[`docs/glossary.md`](docs/glossary.md).

### The Scripts

The programs you run from a terminal are in `bin/end-user/`, and the
package installed from npm gives each as a command, which its
sub-section below names; [Run](#run) shows each at work.

#### fetch-execution-address.js

The address lookup, the command `fetch-execution-address`: it prints the
execution address each validator's withdrawal credentials name, the
address its withdrawals are paid to. Its code is the package in
`fetch-execution-address/`, which this start file loads.

#### get-validator-payments.js

The payments calculator, the command `get-validator-payments`: it works
out the PLS paid to validators over a period of time, by address. Its
code is the package in `get-validator-payments/`, which this start file
loads. [Count a Tax Year](#count-a-tax-year) gives the commands for a
whole tax year.

#### manage-api-keys.js

The key manager of crypto-price-fetchers, the owner's repo of code his
projects share, which [Install](#install) brings, the command
`pulsechain-validator-analytics-api-keys`: it lists the api keys the top
`config-example.json` names, or your own `config.json` in its place
([Configure](#configure)), saved or not, never showing a key's
characters, and saves each key typed, encrypted with your password. The
tools send no key today, so the list is empty.

## Table of Contents

- [Overview](#overview)
  - [The Scripts](#the-scripts)
    - [fetch-execution-address.js](#fetch-execution-addressjs)
    - [get-validator-payments.js](#get-validator-paymentsjs)
    - [manage-api-keys.js](#manage-api-keysjs)
- [Disclaimer](#disclaimer)
- [Screenshot](#screenshot)
- [Prerequisites](#prerequisites)
- [Install](#install)
  - [From npm](#from-npm)
  - [From a Clone](#from-a-clone)
  - [Api Keys](#api-keys)
- [Optional: Verify Download](#optional-verify-download)
- [Update](#update)
- [Uninstall](#uninstall)
- [Run](#run)
  - [fetch-execution-address.js](#fetch-execution-addressjs-1)
    - [Usage of fetch-execution-address.js](#usage-of-fetch-execution-addressjs)
  - [get-validator-payments.js](#get-validator-paymentsjs-1)
    - [Count a Tax Year](#count-a-tax-year)
    - [Usage of get-validator-payments.js](#usage-of-get-validator-paymentsjs)
  - [manage-api-keys.js](#manage-api-keysjs-1)
    - [Usage of manage-api-keys.js](#usage-of-manage-api-keysjs)
  - [Run Programmatically](#run-programmatically)
- [Configure](#configure)
  - [RPC Endpoints](#rpc-endpoints)
- [Lint & Test](#lint--test)
- [Private Key Security](#private-key-security)
- [Development](#development)
  - [Architecture and Engineering References](#architecture-and-engineering-references)
- [License](#license)
- [Road Map](#road-map)
- [Donations](#donations)
- [Contributing](#contributing)

---

## Disclaimer

USE AT YOUR OWN RISK: this software is provided "as is", without warranty
of any kind, as its [license](LICENSE) says. It has not been formally
audited and may contain bugs. Its figures come from the beacon node and
the rpc endpoint it asks, which can be wrong or fail: check them before
you rely on them, for your taxes or for anything else.

---

## Screenshot

The tools print to the terminal, and the repo has no picture of a run.
The address lookup prints a line per validator, each address in EIP-55's
mixed case, as LP Ranger writes addresses:

```text
Validator Execution Addresses:
- ID <validator>: <execution address>
```

The payments calculator logs its progress, then prints what it counted,
as JSON, last: whether the period is over, the range of slots counted,
and the totals, in PLS, each as exact decimal text, by address in
EIP-55's mixed case
([get-validator-payments.js](#get-validator-paymentsjs-1) says what each
holds):

```text
{
  "periodOver": true,
  "blocksCounted": {
    "firstSlot": <the range's first slot>,
    "lastSlot": <its last slot>,
    "firstSlotTime": "<the first slot's time in UTC>",
    "lastSlotTime": "<the last slot's time in UTC>"
  },
  "consensus": {
    "<withdrawal address>": "<PLS withdrawn, less the stake a full exit returns>"
  },
  "execution": {
    "<fee recipient>": "<PLS of tips>"
  }
}
```

---

## Prerequisites

- A terminal.
- Node 24 or later, from [nodejs.org](https://nodejs.org/), with npm, the
  package manager that comes with it, which installs a project's packages
  and runs the commands its `package.json` names. The repo is built and
  tested with npm 12, on Node 24 and 26.
- For a clone of the repo, git, the version-control program, to clone it
  from GitHub, the website that hosts it.
- The validators' indices or public keys.

---

## Install

The tools install in either of two ways. The package on npm gives each
as a command, which runs in any folder. A clone of the repo runs each
with `node`, and is the way to change the code and run its tests
([Lint & Test](#lint--test)). Both read your settings and keys from the
same folder, the folder of your own files ([Configure](#configure)).

### From npm

```bash
npm install --global pulsechain-validator-analytics
```

This installs the package from npm's registry, with the packages it runs
on, crypto-price-fetchers among them, and `--global` puts its three
commands on your path: `fetch-execution-address`,
`get-validator-payments` and `pulsechain-validator-analytics-api-keys`.
When npm's folder for what it installs with `--global` is one your user
cannot write, as with some installs of Node on Linux, npm stops with
`EACCES`;
[npm's docs](https://docs.npmjs.com/resolving-eacces-permissions-errors-when-installing-packages-globally)
say how to give it a folder of your own.

### From a Clone

Clone the repo, then, from its top folder, install the top folder's
packages, then each tool's. npm installs the packages each folder's
`package.json` lists, at the versions its `package-lock.json` keeps:

```bash
git clone https://github.com/nottoseethesun/pulsechain-validator-analytics.git
cd pulsechain-validator-analytics
npm ci
npm ci --prefix fetch-execution-address
npm ci --prefix get-validator-payments
```

The top folder's install brings what the gate runs
([Lint & Test](#lint--test)), including, from npm,
crypto-price-fetchers. From crypto-price-fetchers, this repo runs its key
manager, which saves and lists the api keys; its bins
`run-actionlint` and `run-zizmor`, which the lint runs; and its checks of each command
line's help and of the repo's tracked files, which the tests run. Each
tool's install brings what the tool runs on: commander, the package that
reads its command line, and crypto-price-fetchers, whose helpers check a
day, an url and a settings file, find the folder of your own files, and
give each request its time limit.

### Api Keys

The tools send no api key today: the beacon node and the rpc endpoints
take none. Should a service that takes one be added, its key is kept in
`api-keys.json`, in the folder of your own files
([Configure](#configure)), encrypted with a password you choose, by
crypto-price-fetchers' key store, which keeps keys as LP Ranger, the
owner's bot that manages his 9mm V3 liquidity positions, keeps its own.
The top `config-example.json` lists the services under `apiKeys`, and a
list in your own `config.json`, in the folder of your own files, takes
its place; the
command `pulsechain-validator-analytics-api-keys`, or `npm run api-keys`
in a clone, runs the store's key manager, which lists their keys, never
showing their characters, and saves each one asked for. A key is never a
setting in a file, nor a command-line argument.

---

## Optional: Verify Download

Shows that what you installed is what the repo holds.

From npm, npm checks each package it downloads against the hash npm's
registry keeps for it, its `integrity`, and stops when one differs. Each
version after the first, 1.0.0, is staged on npm by the repo's workflow
on GitHub, and carries provenance, a signed statement of the repository,
workflow and commit that built it, which the package's page on npm's
site shows ([A Release](docs/publish-to-npm.md#a-release)).

From a clone, the steps below show that your clone is at the commit
GitHub has, and that the packages npm installed are the ones the
lockfiles name. git names each commit by a hash of its files and its history, so a
commit's name changes when any of its files does, and two clones at
commits of the same name hold the same files. From the repo's top folder,
these print the commit you have and the commit GitHub has for `main`; the
same 40 characters in both mean you hold the code GitHub holds:

```bash
git rev-parse HEAD
git ls-remote https://github.com/nottoseethesun/pulsechain-validator-analytics.git main
```

`npm ci` downloads every package from npm's registry, checks each against
the hash `package-lock.json` keeps for it, its `integrity`, and stops when
one differs. actionlint and zizmor, the checkers of GitHub Actions
workflow files that the lint runs, the second for security problems, are
downloaded by crypto-price-fetchers' bins `run-actionlint` and
`run-zizmor`, which refuse each unless its SHA-256 is the one that repo
pins.

---

## Update

From npm, install the newest version in place of yours:

```bash
npm install --global pulsechain-validator-analytics@latest
```

From a clone, from the repo's top folder, take the newest commit of
`main`, then install the packages its lockfiles name:

```bash
git pull
npm ci
npm ci --prefix fetch-execution-address
npm ci --prefix get-validator-payments
```

Your settings and keys are in the folder of your own files, apart from
the code ([Configure](#configure)), so an update leaves them as they
are; a newer version may change the shipped defaults in a
`config-example.json`, which any setting of yours stays laid over.
[Configure](#configure) says where a `config.json` kept in a clone's
folders goes.

---

## Uninstall

From npm:

```bash
npm uninstall --global pulsechain-validator-analytics
```

A clone: from the folder that holds it, delete the repo's folder:

```bash
rm -rf pulsechain-validator-analytics
```

Neither deletes your settings and keys, in the folder of your own files
([Configure](#configure)). To delete them too, delete that folder, here
in `~/.config`, where it is unless you set `XDG_CONFIG_HOME`:

```bash
rm -rf ~/.config/pulsechain-validator-analytics
```

---

## Run

The programs are in `bin/end-user/`. Each sub-section below but the last
covers one: first an example of how to run it, then what it does, and,
under its Usage, more examples, of the options and cases that take more;
the payments calculator's also gives, under
[Count a Tax Year](#count-a-tax-year), the commands for a whole tax year.
The last, [Run Programmatically](#run-programmatically), is for a program
of your own that installs the tools' modules from npm.

Each example runs a command the package installs
([From npm](#from-npm)), in any folder. In a clone, the same command line
runs with `node` and its start file, from the repo's top folder:
`node bin/end-user/fetch-execution-address.js` in place of
`fetch-execution-address`, `node bin/end-user/get-validator-payments.js`
in place of `get-validator-payments`, and `npm run api-keys --` in place
of `pulsechain-validator-analytics-api-keys`. Each command line answers
`--help` with its options, more examples and its exit codes, and
[`docs/project-commands.md`](docs/project-commands.md) lists every
command with its flags. A validator is named by its index, such as
`12345`, or its public key, `0x` and 96 hex digits; several are separated
by commas.

### fetch-execution-address.js

```bash
fetch-execution-address --ids 12345
```

This prints the execution address of one validator, by its index.
`fetch-execution-address`, the address lookup, prints the execution
address each validator's withdrawal credentials name, read from the
beacon node at `--beacon-url`, the one its settings name unless given
([Configure](#configure)). In a clone, `npm start -- <options>`, in
`fetch-execution-address/`, runs the same command line.

#### Usage of fetch-execution-address.js

The addresses of two validators, one by index and one by public key,
from a beacon node on this computer:

```bash
fetch-execution-address --ids 12345,<public-key> --beacon-url http://localhost:5052
```

The first lookup above, in a clone, from the repo's top folder:

```bash
node bin/end-user/fetch-execution-address.js --ids 12345
```

The same, through npm, from the tool's folder:

```bash
cd fetch-execution-address
npm start -- --ids 12345
```

### get-validator-payments.js

```bash
get-validator-payments --ids 12345,12346 --start "2026-01-01 00:00:00" --end "2026-12-31 23:59:59"
```

This prints what two validators were paid in 2026, by address: from the
first second of 1 January to the last second of 31 December, in your
computer's time zone, as the settings ship. A block counts in the period
in which it was finalized ([Terms](docs/glossary.md#terms)): one made in
the last minutes of 2026, and finalized in 2027, counts in 2027, and the
last minutes of 2025 count in 2026. So run it once the period is over: a
run before then counts only the blocks finalized so far, and says so, and
a run for a period that has not begun on the chain stops with an error
([The Payments Calculator](docs/architecture.md#the-payments-calculator)).
`get-validator-payments`, the payments calculator, works out the PLS
paid to the validators named from `--start` to `--end`, both
counted, to the second, by address. Each is a date and a time on the
24-hour clock, written `YYYY-MM-DD HH:MM:SS`, so a day's last second is
`23:59:59`, and goes in quotes, since it holds a space. Both are read in
your computer's time zone unless `--tz`, or `timezone` in your
`config.json`, names another, and before it counts, the calculator prints
the period, in that zone and in UTC. It reads its shipped defaults beside
its code, with your `config.json` laid over them
([Configure](#configure)), whichever folder it runs in. In a clone,
`npm start -- <options>`, in `get-validator-payments/`, runs the same
command line.

It prints its progress as it counts and then, last, what it counted, as
JSON:

- `periodOver`: `false` for a period not yet over, whose totals count
  only the blocks finalized so far, and `true` once it is over.
- `blocksCounted`: the range of slots whose blocks it counted, from
  `firstSlot` through `lastSlot`, each with the time it started in UTC,
  `firstSlotTime` and `lastSlotTime`; or `null` when no block was
  finalized in the period. Either may be a slot with no block. For 2026
  in UTC, the first is slot 8343937, at `"2025-12-31T23:48:45Z"`, since
  the blocks of 2025's last 68 slots, from that one on, were finalized in
  2026.
- `consensus`: the withdrawals, less the stake a full exit returns, by
  withdrawal address, in PLS, as exact decimal text, such as
  `"2377.373560479"`.
- `execution`: the tips of the blocks the validators proposed, by fee
  recipient, in PLS, as exact decimal text.

#### Count a Tax Year

Each command below counts a whole tax year, from the first second of its
first day, `00:00:00`, through the last second of its last day,
`23:59:59` on the 24-hour clock, both counted. Run it once the year is
over, in any folder, with your own validators, by index or public key,
separated by commas, in place of `12345,12346`.

The tax year 2026, where it is the calendar year, in your computer's time
zone unless `timezone` in your `config.json` names another:

```bash
get-validator-payments --ids 12345,12346 --start "2026-01-01 00:00:00" --end "2026-12-31 23:59:59"
```

The same year in the time zone of the place whose tax year it is, here
New York's, wherever the computer is:

```bash
get-validator-payments --ids 12345,12346 --start "2026-01-01 00:00:00" --end "2026-12-31 23:59:59" --tz America/New_York
```

A tax year that is not the calendar year, here the United Kingdom's
2026-27, from 6 April 2026 through 5 April 2027, in London's time:

```bash
get-validator-payments --ids 12345,12346 --start "2026-04-06 00:00:00" --end "2027-04-05 23:59:59" --tz Europe/London
```

The tax year 2026 in a clone, from the repo's top folder:

```bash
node bin/end-user/get-validator-payments.js --ids 12345,12346 --start "2026-01-01 00:00:00" --end "2026-12-31 23:59:59"
```

The same, through npm, in `get-validator-payments/`:

```bash
npm start -- --ids 12345,12346 --start "2026-01-01 00:00:00" --end "2026-12-31 23:59:59"
```

[Usage](#usage-of-get-validator-paymentsjs) gives the number of requests
a year's run makes.

#### Usage of get-validator-payments.js

`--tz` names the time zone of `--start` and `--end` in place of your
computer's: in full, as the [tz database](docs/glossary.md#terms) names
it, such as `America/New_York`, `Europe/London` or `Asia/Tokyo`, or
`UTC`; `--help` shows your computer's by that name. An abbreviation, such
as `EST`, is refused. Each moment gets the offset from
UTC its zone had then, daylight saving time included, so a year in New
York starts at 05:00 UTC. To read every run in one zone, wherever the
computer is, set `timezone` in your `config.json`
([Configure](#configure)); `--tz` takes its place for one run.
[Count a Tax Year](#count-a-tax-year) shows `--tz` at work.

A time the zone's clocks skip, or show twice, as they move for daylight
saving time, such as 02:30:00 on 8 March 2026 in New York, is refused,
naming its option, before anything is asked.

It asks the beacon node for each slot finalized in the period, one
request each, about as many as the period holds: 8,640 for a day of
10-second slots and 3,153,600 for a year of 365 days;
and, for each block a validator named proposed, the rpc endpoint for the
block and for each of its transactions' receipts. What one validator was
paid on one day, in UTC, a period of 8,640 slots:

```bash
get-validator-payments --ids 12345 --start "2026-11-20 00:00:00" --end "2026-11-20 23:59:59" --tz UTC
```

The same day, in a clone, through npm, in `get-validator-payments/`:

```bash
npm start -- --ids 12345 --start "2026-11-20 00:00:00" --end "2026-11-20 23:59:59" --tz UTC
```

### manage-api-keys.js

```bash
pulsechain-validator-analytics-api-keys
```

This lists each key the project's `apiKeys` names, saved or not, never
showing its characters, and asks for each one not saved:
`pulsechain-validator-analytics-api-keys` runs
`bin/end-user/manage-api-keys.js`, the key manager, as `npm run api-keys`
does in a clone. The tools send no key today, so it lists none.

#### Usage of manage-api-keys.js

A program that opens the keys, the key manager among them, takes the
key store's password from the environment variable `API_KEYS_PASSWORD`
when it holds one, and asks for it only when it does not;
[`docs/engineering.md`](docs/engineering.md) says how
a terminal can keep it there.

Whether the password in `API_KEYS_PASSWORD` opens every saved key, by
its exit code, 0 when it does; while no key is saved, any password does.
Run with no `API_KEYS_PASSWORD` set, it says so and ends with exit code 1:

```bash
pulsechain-validator-analytics-api-keys check-password
```

Its commands, with examples and its exit codes:

```bash
pulsechain-validator-analytics-api-keys --help
```

### Run Programmatically

The address lookup's module, the payments calculator's and the module
that reads a date and time in a time zone are in the same package, which
a program of your own installs in its own project, with
`npm install pulsechain-validator-analytics`, and imports by name.
[`docs/run-programmatically.md`](docs/run-programmatically.md) shows the
package's use from a program of your own: the install, and an example
program for each use.

---

## Configure

Each tool reads its shipped defaults first: the `config-example.json` in
its folder, beside its code, which holds every setting the tool reads,
each with its default. Your own settings, and the key store's files, are
in the folder of your own files, in your home folder:
`~/.config/pulsechain-validator-analytics/`, or
`pulsechain-validator-analytics/` in the folder `XDG_CONFIG_HOME` names,
when it names one by its full path. A clone and the installed package
read the same files there, and an update of either leaves them as they
are. Each command line's `--help` names its `config.json` there by its
full path.

| File, in the folder of your own files | What it holds |
| ------------------------------------- | ------------- |
| `fetch-execution-address/config.json` | The address lookup's settings |
| `get-validator-payments/config.json` | The payments calculator's settings |
| `config.json` | The services whose keys the key store keeps, `apiKeys`, in place of the shipped list |
| `api-keys.json` | Those keys, encrypted, which the key manager writes ([Api Keys](#api-keys)) |

No program reads a `config.json` or an `api-keys.json` in the repo's
folders, nor in the package's. One kept in a clone, beside a
`config-example.json`, is read once it is moved to the same place in the
folder of your own files, here the payments calculator's, from the
repo's top folder, with the folder in `~/.config`, where it is unless
you set `XDG_CONFIG_HOME`:

```bash
mkdir -p ~/.config/pulsechain-validator-analytics/get-validator-payments
mv get-validator-payments/config.json ~/.config/pulsechain-validator-analytics/get-validator-payments/config.json
```

A setting in a tool's `config.json` takes the place of the same one in
its shipped defaults, so that file needs only the settings you change,
and without it the tool runs on the shipped defaults. To change a
setting, make the tool's folder there, and in it a `config.json` that
holds the setting, here the time zone the payments calculator reads
`--start` and `--end` in, with the folder in `~/.config`:

```bash
mkdir -p ~/.config/pulsechain-validator-analytics/get-validator-payments
echo '{ "timezone": "America/New_York" }' > ~/.config/pulsechain-validator-analytics/get-validator-payments/config.json
```

Before a tool takes a setting, it checks each file against its JSON
Schema, a description of the keys the file may hold and the kind of
value each takes: a file that is not JSON, a key it does not read, a
value of the wrong kind, or a setting the shipped defaults leave out
stops the run, with every problem listed, one line each, each naming its
file.

The address lookup has two settings: `beacon_url`, the beacon node's api
it asks unless `--beacon-url` names another, and `request_timeout_ms`, how
long a lookup may go without an answer before it gives its error in place
of the address, in milliseconds, from 1 to 2147483647. Its shipped
defaults are in `fetch-execution-address/config-example.json`. The
payments calculator's are in `get-validator-payments/config-example.json`,
and it reads these settings:

| Setting | What it sets |
| ------- | ------------ |
| `beacon_url` | the beacon node's api it asks |
| `rpc_url` | the rpc endpoint it asks |
| `slot_interval_seconds` | the length of the chain's slots, which turns a moment into a slot: 10 on PulseChain |
| `slots_per_epoch` | the slots in an epoch, which turns an epoch into its first slot: a validator's withdrawable epoch, and each epoch the chain finalizes, which sets the blocks a period counts: 32 on PulseChain |
| `max_effective_balance` | the stake, in PLS, which a full exit returns and the calculator leaves out of the payments: 32,000,000 on PulseChain |
| `gwei_to_pls` | the gwei in one PLS, a power of ten from 1 to 10^15: 1,000,000,000 |
| `concurrency` | how many requests it has open at once |
| `retry_delay_ms` | the wait before a failed request is tried again, times its attempt, in milliseconds, from 0 to 536870911, so its longest wait, 4 times it, is one Node's timers keep |
| `request_timeout_ms` | how long a request may take, its whole answer read, before it counts as failed, in milliseconds, from 1 to 2147483647, the longest Node's timers keep |
| `timezone` | the time zone `--start` and `--end` are read in when `--tz` is not given: one named in full, such as `"America/New_York"`, or `"UTC"`, as `--tz` takes it, or `null`, as shipped, for your computer's time zone |

The top `config-example.json` holds only `apiKeys`, the services whose
keys the key store keeps: none today. Each `config-example.json` named
here is in the repo's folder in a clone, and in the package's folder
where it is installed: `pulsechain-validator-analytics/` in the folder
`npm root --global` prints.

### RPC Endpoints

The calculator asks its rpc endpoint for blocks and receipts through two
json-rpc methods, `eth_getBlockByNumber` and `eth_getTransactionReceipt`,
which a PulseChain full node answers. Its default is the endpoint on
PulseChain's own domain, <https://rpc.pulsechain.com>. A busy public
endpoint can turn requests away with HTTP 429, its rate limit. When the
calculator meets it, lower `concurrency`, or name another endpoint in
`rpc_url`, such as one of these public ones:

- **PublicNode**, <https://pulsechain-rpc.publicnode.com>: run by
  Allnodes, a company that hosts blockchain nodes.
- **thirdweb**, <https://369.rpc.thirdweb.com>: run by thirdweb, a company
  that makes tools for building apps on blockchains; 369 is PulseChain's
  chain id.

PulseChain's block explorer, BlockScout, answers json-rpc too, at
<https://api.scan.pulsechain.com/api/eth-rpc>, but only
`eth_blockNumber`, `eth_getBalance` and `eth_getLogs`, as its
[api page](https://api.scan.pulsechain.com/eth-rpc-api-docs) lists, so it
cannot serve the calculator.

---

## Lint & Test

The gate, LP Ranger's, runs the lint, the tests and the security audits,
and must pass before every commit and push. The lint runs ESLint, which
checks JavaScript against rules; markdownlint, which checks the form of
Markdown files; the check of Prettier, a program that formats code;
actionlint, which checks the GitHub Actions workflow files; zizmor, which
checks them for security problems; and knip, which finds files nothing
uses. From the repo's top folder, after the installs of
[From a Clone](#from-a-clone):

```bash
npm run lint      # the linters above
npm test          # the tests, on Node's test runner
npm run check     # the whole gate, as CI runs it
```

The tests `npm test` runs ask nothing outside your computer: the tools
run against a stand-in beacon node and rpc endpoint served locally. The
system test of the package on npm, which asks npm's registry, runs only
when asked, with `npm run test:lxd`
([The System Test of the Package](docs/publish-to-npm.md#the-system-test-of-the-package)).
[`docs/engineering.md`](docs/engineering.md) lists the tests.

---

## Private Key Security

The tools hold no private key: they read what the chain says of
validators, which anyone can read, and print it. They need only the
validators' indices or public keys, which are public.

No api key is sent today. Should one be added, it is kept as
[Api Keys](#api-keys) describes: encrypted in `api-keys.json`, in the
folder of your own files, by AES-256-GCM with a key made from your
password by PBKDF2-SHA512 at
600,000 rounds, as LP Ranger keeps its keys, with the password kept
nowhere on disk.

---

## Development

The repo follows the coding standards of LP Ranger: its `CLAUDE.md` and
everything under its `docs/claude/`.

### Architecture and Engineering References

The `docs/` folder holds six references:

- [`docs/architecture.md`](docs/architecture.md): how the tools work.
- [`docs/engineering.md`](docs/engineering.md): the files, the gates, the
  tests and CI: the checks GitHub runs, through its GitHub Actions
  service, on each pull request and each push to `main`.
- [`docs/project-commands.md`](docs/project-commands.md): every command,
  with its flags and an example.
- [`docs/run-programmatically.md`](docs/run-programmatically.md): the
  package's use from a program of your own, with an example of each use.
- [`docs/publish-to-npm.md`](docs/publish-to-npm.md): what the package
  on npm holds, how a version of it reaches npm, and the optional system
  test of the package, which runs only when asked.
- [`docs/glossary.md`](docs/glossary.md): the tools and terms the docs
  name without introducing them.

The banner's caption is given in Sindarin, an Elvish language of J. R. R.
Tolkien's, beside the English, and the link beneath it opens a page that
plays a spoken reading of the Sindarin.
[The Listening Page](docs/engineering.md#the-listening-page) says how
that page is built and deployed. The Sindarin and its reading were made
with
[tolkien-language-and-speech-tools](https://github.com/nottoseethesun/tolkien-language-and-speech-tools),
the owner's tools for Sindarin: a lookup of words in a lexicon of
Tolkien's languages, a tool that writes a Sindarin text as its sounds,
and one that speaks it. Its docs give the method, the rules of grammar
and of pronunciation, and what was chosen for this caption.

---

## License

Licensed under the Apache License, Version 2.0. See [LICENSE](LICENSE) for
the full text.

---

## Road Map

The repo lists no planned work yet, and no bug is known.

---

## Donations

The owner takes donations for his projects at the address in
[LP Ranger's Donations](https://github.com/nottoseethesun/lp-ranger#donations).

---

## Contributing

Bug reports and ideas for new features and improvements are welcome, in
the [Issues](https://github.com/nottoseethesun/pulsechain-validator-analytics/issues)
tab. A change must pass `npm run check` ([Lint & Test](#lint--test)).
