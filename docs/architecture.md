# pulsechain-validator-analytics — System Architecture

pulsechain-validator-analytics answers two questions about PulseChain
validators: which address a validator's withdrawals go to, and how much PLS
validators were paid over a period of time, on the consensus and execution
layers, by address. Each answer comes from a command-line tool that runs
on Node, the program that runs JavaScript outside a browser.

Three companion references sit alongside this one:

- [`docs/engineering.md`](engineering.md): the files on disk, the gates,
  the tests and CI, the checks GitHub, the website that hosts the repo,
  runs on each pull request and each push to `main`.
- [`docs/project-commands.md`](project-commands.md): every command,
  those the repo's `package.json` files give npm, Node's package manager,
  to run and those run with `node` or `source`, with its flags.
- [`docs/publish-to-npm.md`](publish-to-npm.md): the package the repo
  publishes on npm, the steps of a release, and the package's system
  test.

---

## Table of Contents

- [The Tools](#the-tools)
- [The User's Files](#the-users-files)
- [The Execution Address](#the-execution-address)
- [The Payments Calculator](#the-payments-calculator)
- [Api Keys](#api-keys)
- [crypto-price-fetchers](#crypto-price-fetchers)
- [Technology Choices](#technology-choices)

---

## The Tools

Each question has a tool of its own, in its own folder and package.

| Tool | Where | What it answers |
| ---- | ----- | --------------- |
| The address lookup | `fetch-execution-address/` | The address each validator's withdrawal credentials name. A package of its own. |
| The payments calculator | `get-validator-payments/` | The PLS paid to validators over a period of time, by address: consensus layer withdrawals, less the stake a full exit returns, and execution layer tips. A package of its own. |

Each tool is a command line, declared with commander, the package that reads
a command line's options and writes its help, with examples of its common
uses and its exit codes, beside a module that does its work, which the
tests run directly. `lib/validator-ids.js` is the check of the validators
both command lines take: each a public key, 0x and 96 hex digits, or an
index.

The repo is also a package on npm, `pulsechain-validator-analytics`,
which installs with no clone of the repo. Installed with
`npm install --global`, it gives each command line as a command, the key
manager's among them, each the start file in `bin/end-user/` that a clone
runs. Installed in a project of your own, it gives a program the modules
that do the tools' work, with the one that reads a date and time in a
time zone, `get-validator-payments/local-time.js`.
[`publish-to-npm.md`](publish-to-npm.md) says what it holds and how a
version reaches npm, and [`run-programmatically.md`](run-programmatically.md)
shows the modules' use.

---

## The User's Files

What is the user's, each tool's settings and the key store's list of
services and its keys, is kept apart from the code, in the folder of the
user's own files, in the home folder, which the README's
[Configure](../README.md#configure) names, with each file it holds. npm
empties an installed package's folder at each update, so a file kept
there would be lost, and a clone of the repo and the installed package
read the same files, so neither holds one. The shipped defaults stay
beside the code: each tool's
`config-example.json`, in its folder, and the top `config-example.json`,
which lists the services. A missing settings file gives the shipped
defaults; the key manager writes `api-keys.json`, and makes the folder
when it is not there. `lib/own-folder.js` works out each path when it is
asked, with crypto-price-fetchers' `settingsFolder`, which each caller
hands it from its own packages: `lib/`, the code both tools share,
imports no package, so a tool of a clone runs with the packages its own
folder installs.

A clone of an earlier version kept the user's files in its own folders,
where no program reads them now: each tool's `config.json` beside its
`config-example.json`, and the key store's `config.json` and
`api-keys.json` at the top. Updated, such a clone would run on the
shipped defaults, so a command that would read one of them stops, with
exit code 1, naming the file and `bin/migrate-to-config-under-home-dir.js`,
which moves each to the same path in the folder of the user's own files,
or none, when any is there already. The tools stop as on a refused
`config.json`, so `--help` still prints; the key manager stops every run
but a help's. The code that finds the files, words the stop and moves
them is crypto-price-fetchers'
(`crypto-price-fetchers/util/migration/files-left-in-clone`), which takes
this repo's list of the files, `CLONE_FILES`; the list serves this
one-time migration, so it is in `tools/migration/clone-files.js`, apart
from `lib/`.

---

## The Execution Address

A validator's withdrawals go to the address its withdrawal credentials name,
which the beacon chain keeps on its record of the validator.
`fetch-execution-address/execution-address.js` looks up each validator, by
public key or index, at the beacon chain's finalized state, through a beacon
node's api: `beacon_url` in its settings, the shipped defaults in
`fetch-execution-address/config-example.json`, the public one on
PulseChain's own domain, with the user's `config.json` laid over them
([The User's Files](#the-users-files)), unless `--beacon-url` names another
(`readShippedSettings`, `readSettings`). When `config.json` is refused,
the command line's help shows the shipped default and any other run stops
on its problems; when the shipped defaults are refused, every run stops,
`--help` among them. A lookup the beacon node gives no answer to within
the settings' `request_timeout_ms` counts as one that cannot be made.
Withdrawal credentials of the 0x01 kind, and of the 0x02
kind, which EIP-7251 adds for a validator whose balance compounds, name an
address in their last 20 bytes, which the lookup writes in EIP-55's mixed case, as LP
Ranger writes addresses; other credentials name none. A validator that cannot be
looked up gets the error in place of its address, and the others are still
looked up.

A validator's fee recipient is set in its validator client, not on the
beacon chain's record of the validator, so this tool cannot read it.

---

## The Payments Calculator

A validator is paid in two ways: withdrawals from its balance on the
consensus layer, and the tips of the blocks it proposes, on the execution
layer. `get-validator-payments/fetch-validator-payments.js` adds up both,
over a period of time: from its first second to its last, both counted,
each in seconds since 1970 in UTC.

The command line, `get-validator-payments/index.js`, reads the period from
`--start` and `--end`, each a date and a time on the 24-hour clock,
written `YYYY-MM-DD HH:MM:SS`, in a time zone: the one `--tz` names, in
full, as the tz database names it, such as America/New_York, or UTC, or
else `timezone` in the settings, named the same way, or, when that is
null, as shipped, the computer's, as Node reads it, from the environment
variable TZ when that is set. `get-validator-payments/local-time.js`
turns each into seconds, with the offset from UTC the zone had at that
moment, from Node's time zone database, its copy of the tz database: it
tries the offsets the zone has a day before and a day after the date and
time, which are the offsets on either side of a change of its clocks near
that time, so the moment's own offset is one of them unless the zone
changes its clocks twice within two days. It keeps each moment at which
the zone's clocks show the date and time. A time the clocks skip, as they go forward, has no
such moment, and one they show twice, as they go back, has two; the
command line refuses both, naming the option, before anything is asked.
It refuses an abbreviation, such as EST, which Node reads as Panama's
time, which keeps no daylight saving time, and a `--start` after `--end`.
When the zone is to be the computer's and Node can read none, from a TZ
that names no zone or is set empty, it stops before anything is asked,
saying to name one with `--tz` or `timezone`. Before it counts, it
prints the period, in its zone and in UTC.

The beacon chain counts time in slots, from its genesis: a slot's time
is the genesis time plus `slot_interval_seconds` for each slot since, a
whole second, so counting both ends to the second counts every slot of a
period once: a year that ends at 23:59:59 on 31 December
and the next, which starts at 00:00:00 on 1 January, share no slot and
leave none out. The calculator scans the slots of the blocks finalized in
the period (step 2), several at once:

1. It reads the genesis time, and turns the period into slots at
   `slot_interval_seconds` a slot: from the first slot at or after its
   first second to the last at or before its last second. A period that
   holds no slot, as one that ends before genesis, stops the run.
   PulseChain's slots are ten seconds long, as its beacon node's spec
   says, and every block since genesis carries the time that predicts.
   So the setting is 10.
2. It counts each block in the period in which it was finalized, as
   accounting does, since a block not yet final may still be dropped: a
   block made in a period's last minutes, and finalized after it, counts
   in the next period. The beacon chain
   finalizes an epoch at a time, `slots_per_epoch` slots, 32 on
   PulseChain: the block at the epoch's first slot, or the last before
   it, and every block before; each of its states records the last epoch
   finalized. So the calculator reads, from the beacon node, the last
   epoch finalized in the state at the slot before the period's first,
   and in the state at its last slot, and counts the blocks after the
   first slot of the first of those epochs, through the first slot of the
   second. A period that starts at or before genesis has no slot before
   its first: it counts from genesis's block, which is final from the
   start, and reads only the second state. The node must keep the chain's
   past states to give them; one that cannot give a state stops the run.
   When
   the chain finalizes on time, a block is finalized 64 to 95 slots after
   its own, 11 to 16 minutes on PulseChain, so a period counts about as
   many slots as it holds. Before those, it reads the slot of the chain's
   newest block: a period that starts more than a slot after it has not
   begun on the chain, and stops the run; one that ends after it is not
   over, and counts only the blocks finalized in the newest block's
   state, which the run says before it scans, again above the totals,
   and in the JSON it prints last, with `periodOver` false
   ([get-validator-payments.js](../README.md#get-validator-paymentsjs-1)).
3. It looks up each validator, by public key or index, at the finalized
   state, with its withdrawable epoch, the epoch from which its full exit
   can come. One the beacon node does not know stops the run.
4. For each slot's block, it adds each withdrawal to a validator named to
   the consensus layer's total for the withdrawal's address, in gwei, the
   unit the beacon node gives amounts in. A
   validator's stake, 32,000,000 PLS on PulseChain (`max_effective_balance`),
   is a deposit, not a payment: a withdrawal before the validator's
   withdrawable epoch is a partial one, of what its balance holds above the
   stake, and counts in full; its full exit, the withdrawal at or after that
   epoch, returns the whole balance, so only what it pays above the stake
   counts, none when penalties left less. `slots_per_epoch`, 32 on
   PulseChain, turns the epoch into a slot. A slot with no block is
   skipped: the beacon node answers 404 for it. A slot it answers with 400,
   a request it calls invalid, as for a slot it cannot give, is skipped as
   well; neither is asked again. The calculator reads every 404 as an empty
   slot, so the node it asks must keep every block of the period; a
   node that has pruned old blocks would drop their payments, logging each
   as an empty slot.
5. For each block a validator named proposed, it reads the execution block
   from the rpc endpoint, the json-rpc api of an execution-layer node, and adds each transaction's tip, the lesser of
   its priority fee and its fee cap over the base fee (a legacy
   transaction's gas price is both), times the gas its receipt says it
   used, to the execution layer's total for the block's fee recipient, in
   wei.
6. A slot adds nothing to the totals until every read it needs has
   succeeded, so a slot whose read fails adds nothing. The totals are keyed by
   address in EIP-55's mixed case, as LP Ranger writes addresses, so one
   address has one key whatever case the beacon node gives it in.
7. Every amount is added up as a BigInt, since a full exit's amount in
   gwei is above 2^53, the largest whole number a JavaScript number holds
   exactly, and each total is written as exact decimal PLS, by
   crypto-price-fetchers' `decimalFromRaw`: the gwei totals with as many
   decimal places as `gwei_to_pls`, a power of ten, has zeros, and the
   wei totals with 18.

A request that fails is tried again, four more times, after a wait that
grows with each attempt, and none after the last: a server error, a rate limit, an answer not all
there, its body included, within 30 seconds (`request_timeout_ms`), or an
endpoint that cannot give a block or a receipt it should have. Each read
is asked again by itself, the genesis time, the chain's newest block, a
state's finality, each validator, a slot's block, the block a validator proposed in it and each of that block's
receipts, so each is asked for at most five times, and a read that fails
costs no other read another request. Anything still unread
after every attempt, the genesis time, the newest block, a state's finality, a validator, a slot's block, a proposed block or a
transaction's receipt, fails the run, rather than leaving its payments out
of the totals.

The settings are the shipped defaults, `config-example.json` beside the
calculator's code, which holds every setting, with the user's
`config.json` laid over them ([The User's Files](#the-users-files)), each
setting there taking the place of the same one. `readConfig` reads them, and
`get-validator-payments/index.js`, which
`bin/end-user/get-validator-payments.js` loads, hands them to the
calculator: the beacon api and rpc endpoint, the seconds per slot, gwei
per PLS, the stake, the slots per epoch, the slots asked at once, the
wait between attempts and the time a request may take. One setting is
the command line's alone: `timezone`, the time zone it reads the period
in when `--tz` is not given; the calculator takes the period in seconds.
No setting's
default is written in the code. PulseChain's beacon node gives the chain's values
in its spec (`/eth/v1/config/spec`): SECONDS_PER_SLOT 10, SLOTS_PER_EPOCH
32, and MAX_EFFECTIVE_BALANCE 32,000,000,000,000,000 gwei, 32,000,000 PLS;
a test holds the shipped settings to them. Before the calculator takes a
setting, `readConfig` checks each file against its JSON Schema,
`SETTINGS_SCHEMA`, with crypto-price-fetchers' shared reader of settings
files, `readLaidSettings`: a file
that is not JSON, a key the schema does not name, a value of the wrong
kind, such as a `concurrency` of "two", or a `timezone` that is no time
zone named in full, which `local-time.js` checks as it checks `--tz`, or
a setting the shipped defaults leave out stops the run, with every
problem listed, before the chain is asked.

---

## Api Keys

The tools send no api key: the beacon api and the rpc endpoints take none.
The repo is ready for one all the same, through the key store of
crypto-price-fetchers, the owner's repo of code his projects share
([crypto-price-fetchers](#crypto-price-fetchers)), set up as in
pulsechain-analytics and x1-validator-analytics, the owner's other projects
that install it: the top `config-example.json` lists the services whose
keys the programs send, under `apiKeys`, empty today, and the user's
`config.json` in the folder of the user's own files may list others in
its place ([The User's Files](#the-users-files)). The command
`pulsechain-validator-analytics-api-keys`, or `npm run api-keys` in a
clone, runs the store's key manager, `bin/end-user/manage-api-keys.js`,
whose help and messages name the command that runs it, and whose help
in a clone names `pulsechain-validator-analytics-api-keys` too, as the
command an install from npm gives; and
`bin/unlock-api-keys.sh`, a script in the repo's `bin/` and a copy of
crypto-price-fetchers', keeps the password for a terminal. A key would be
kept in `api-keys.json`, in the folder of the user's own files,
encrypted with the user's password.

---

## crypto-price-fetchers

This repo installs [crypto-price-fetchers](https://github.com/nottoseethesun/crypto-price-fetchers)
from npm, as a dependency the top folder's `npm ci` installs, for
the key store, for the lint rules against printing a secret and against a
default made with `||` (`no-or-default`), for `run-actionlint` and
`run-zizmor`, which run actionlint, the checker of GitHub Actions workflow
files, and zizmor, their checker for security problems, each from its
official release, refused unless its SHA-256 and its program's are the
ones crypto-price-fetchers pins, for the code that finds, names and moves
the files of a user's that a clone kept, and hides them from a run a test
starts ([The User's Files](#the-users-files)), and for the checks its
tests make of each command line's help and of the repo's tracked files.
Each tool's package
installs it too, by the same range of its versions, for its helpers: `dayStartSeconds`,
which reads a day written YYYY-MM-DD and refuses a day the calendar does
not have, `isHttpUrl`, `endQuietlyWhenOutputCloses`, which ends a command
line quietly when the program reading its output stops,
`fetchWithinTimeLimit`, which sends a request and reads its whole answer
within a time limit, naming the server when the time runs out, `eip55`,
which writes an address in EIP-55's mixed case, the shared reader of
settings files and the kinds of value of its settings schemas, which read
each tool's `config-example.json` with its `config.json` laid over it and
check them against their JSON Schema, the preload of stand-in settings
the tests hand a tool an empty `config.json` with, in place of the
owner's, `settingsFolder`, which gives the folder of the user's own
files, `leftInCloneProblem`, which words a tool's stop on a `config.json`
left in a clone, and `decimalFromRaw`, which writes an amount held in a
smaller unit as exact decimal text.

The three `package.json` files name the same range of its versions,
`^2.5.0`: 2.5.0 or any later version 2. A test holds them equal, and holds
the range to 2.5.0 or later, the first version whose key manager's help,
run from a clone, names the command an install from npm gives. Each `package-lock.json`
keeps the version installed, which `npm ci`
installs. A change there reaches this repo in a newer version, once each
lockfile takes it. From the repo's top folder, these set each
`package.json`'s range to start at the newest version on npm, and install
that version, which each lockfile then keeps:

```bash
npm install crypto-price-fetchers@latest
npm install --prefix fetch-execution-address crypto-price-fetchers@latest
npm install --prefix get-validator-payments crypto-price-fetchers@latest
```

---

## Technology Choices

- **Node 24 or later**, ES modules, and Node's own test runner.
- **Node's own `fetch`** for the beacon api and the rpc endpoint.
- **Node's own time zone database**, through `Intl.DateTimeFormat`, for a
  time zone's offset from UTC at a moment.
- **commander** for each command line but `bin/unlock-api-keys.sh`, a shell script whose help is written in it.
