# pulsechain-validator-analytics — Run Programmatically

How a program of your own uses the two tools' code, as the package
pulsechain-validator-analytics, installed from npm's registry: the
install, then one example program for each use, from the address
lookup's execution addresses to the payments calculator's totals over a
period in a time zone. Each example imports only what the package's
`exports`, in its `package.json`, names. The package holds no tool: the
tools run from a clone of the repo, as the README's
[Install](../README.md#install) says, and
[The Package](publish-to-npm.md#the-package) says why.

The README's [Run Programmatically](../README.md#run-programmatically)
links this doc. The README's [Overview](../README.md#overview)
introduces the two tools and links the glossary, which introduces the
tools and terms this doc names without introducing them, and the
README's [Configure](../README.md#configure) gives their settings.

---

## Table of Contents

- [Install](#install)
- [Execution Addresses](#execution-addresses)
- [Payments Over a Period](#payments-over-a-period)
- [A Period in a Time Zone](#a-period-in-a-time-zone)

---

## Install

In the folder that will hold your program:

```bash
npm init -y
npm pkg set "overrides.ethers.ws=^8.23.0"
npm install pulsechain-validator-analytics
```

Your program runs on Node 24 or later, as the README's
[Prerequisites](../README.md#prerequisites) says: on an older Node, npm
installs the package with only a warning, `EBADENGINE`, and the package
is not tested there.

`npm init -y` makes the folder's `package.json`, the file that names the
packages your project installs, and keeps what one already there holds.
`npm pkg set` adds an override to it, a version npm installs in place of
the one a package names: ethers, which the package installs through
crypto-price-fetchers, names ws 8.21.0, which `npm audit` reports at high
severity, as advisory GHSA-37g9-w4hg-h9qr, a way to exhaust the memory of
a program that holds a WebSocket connection open. ws 8.23.0 fixes it. The package opens no
WebSocket, but without the override npm reports the advisory at each
install. npm takes an override only from your project's own
`package.json`, never from a package it installs, so the repo's own
override does not reach your project
([Its Dependencies](publish-to-npm.md#its-dependencies)).

Each example below is a program of its own: save it in that folder, in a
file whose name ends in `.mjs`, and run it with `node` there. The ending
`.mjs` tells Node that the file is an ES module, the kind of JavaScript
file that may use `import`, as the examples do, and `await` outside a
function. The examples ask PulseChain's own beacon api and rpc endpoint,
which the package's shipped settings name
([What It Ships](publish-to-npm.md#what-it-ships)). A newer version of
the package is taken with
`npm install pulsechain-validator-analytics@latest`.

---

## Execution Addresses

The address lookup reads its settings as its command line does:
`readShippedSettings` reads its shipped defaults, beside its code in the
package, and `readSettings` lays the `config.json` beside them over
them. An installed package has no `config.json` there, so the shipped
beacon api, PulseChain's own, holds; to ask another beacon node, give its
api as `fetchValidatorExecutionAddress`'s second argument. Each validator, by index or public key, gets its execution address
in EIP-55's form, the words of `NOT_SET` when its withdrawal credentials
name none, or the error that stopped its lookup.

```js
import {
  fetchValidatorExecutionAddress,
  readSettings,
  readShippedSettings,
} from "pulsechain-validator-analytics/fetch-execution-address/execution-address";

const settings = readSettings(readShippedSettings());
const addresses = await fetchValidatorExecutionAddress(
  ["12345", "12346"],
  settings.beacon_url,
  { timeoutMs: settings.request_timeout_ms },
);
for (const [id, address] of Object.entries(addresses)) {
  console.log(`${id}: ${address}`);
}
```

---

## Payments Over a Period

`getValidatorPayments` takes the period as its first and last seconds,
both counted, each a whole number of seconds since 1970-01-01 00:00:00
UTC. `readConfig()` reads the calculator's shipped defaults, beside its
code in the package, with the `config.json` of the folder the program
runs in laid over them, when it holds one
([Configure](../README.md#configure) gives the settings). That file may
hold only the calculator's settings: one that holds any other key, as a
project's own `config.json` may, or is not JSON, stops the example with
every problem listed. `readConfig("<file>")` reads the file named in
its place, such as `readConfig("validator-payments.json")`, and a file
that is not there gives the shipped defaults alone. The calculator
asks the beacon node for each slot finalized in the period, one request
each
([Usage of get-validator-payments.js](../README.md#usage-of-get-validator-paymentsjs)
gives the count for a day and for a year), prints its progress as it
scans and then its totals, and returns the object the command line
prints last, as JSON: `periodOver`, false for a period not yet over;
`blocksCounted`, the first and last slots of the range it counted, with
their times in UTC, or null; and the totals by address, `consensus` and
`execution`, in PLS, as exact decimal text
([get-validator-payments.js](../README.md#get-validator-paymentsjs-1)
says what each holds). It counts each block in the period in which it
was finalized, a period not yet over only to the blocks finalized so
far, and throws an error for one that has not begun on the chain
([The Payments Calculator](architecture.md#the-payments-calculator)).
This example counts 1 January 2026 in UTC.

```js
import {
  getValidatorPayments,
  readConfig,
} from "pulsechain-validator-analytics/get-validator-payments/fetch-validator-payments";

const first = Date.UTC(2026, 0, 1) / 1000;
const last = Date.UTC(2026, 0, 2) / 1000 - 1;
const paid = await getValidatorPayments(["12345"], first, last, readConfig());
console.log(JSON.stringify(paid, null, 2));
```

---

## A Period in a Time Zone

The calculator's command line reads a date and a time in a time zone with
`local-time.js`, beside the calculator, and a program can too:
`wallClockSeconds` reads a date and a time written `YYYY-MM-DD HH:MM:SS`
on the 24-hour clock, or gives null; `timeZoneNamed` reads a zone named
in full, such as America/New_York, or UTC, or gives null; and `momentsAt`
gives the moments at which the zone's clocks show that date and time:
one, none for a time they skip, as they go forward, and two for one they
show twice, as they go back. This example counts 2026 in New York, which
runs from 05:00:00 UTC on 1 January 2026 to 04:59:59 UTC on 1 January
2027, and refuses a zone or a date and time either function cannot read,
and a time that is not one moment.

```js
import {
  getValidatorPayments,
  readConfig,
} from "pulsechain-validator-analytics/get-validator-payments/fetch-validator-payments";
import {
  momentsAt,
  timeZoneNamed,
  wallClockSeconds,
} from "pulsechain-validator-analytics/get-validator-payments/local-time";

/**
 * The one moment at which a zone's clocks show a date and time.
 *
 * @param {string} text - The date and time, "YYYY-MM-DD HH:MM:SS"
 * @param {string} zone - The zone, as timeZoneNamed gives it
 * @returns {number} The moment, in seconds since 1970
 * @throws {Error} When the text is no date and time written that way, or the zone's clocks skip it or show it twice
 */
function momentIn(text, zone) {
  const wallClock = wallClockSeconds(text);
  if (wallClock === null) {
    throw new Error(`${text} is no date and time written YYYY-MM-DD HH:MM:SS`);
  }
  const moments = momentsAt(wallClock, zone);
  if (moments.length !== 1) {
    throw new Error(`${zone}'s clocks skip ${text}, or show it twice`);
  }
  return moments[0];
}

const zone = timeZoneNamed("America/New_York");
if (zone === null) {
  throw new Error("America/New_York is no time zone named in full");
}
const first = momentIn("2026-01-01 00:00:00", zone);
const last = momentIn("2026-12-31 23:59:59", zone);
console.log(
  `2026 in ${zone}: ${new Date(first * 1000).toISOString()} through ${new Date(last * 1000).toISOString()}`,
);
const paid = await getValidatorPayments(["12345"], first, last, readConfig());
console.log(JSON.stringify(paid, null, 2));
```
