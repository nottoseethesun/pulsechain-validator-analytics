/**
 * Tests of the examples of the tools' use from a program, in
 * `docs/run-programmatically.md`, which the README's section Run
 * Programmatically links: its install, which installs the package by its
 * name after an override of ws equal to the repo's own; each use has one
 * block of JavaScript, which imports from the package only the subpaths
 * its `exports` names, and only the names those modules export; and each
 * example runs as pasted and prints what the doc says,
 * against a stand-in beacon node and rpc endpoint served on this computer
 * (`helpers/stand-in-pulsechain.js`).
 * @module test/run-programmatically.test
 *
 * An example runs in a temp folder of its own, whose `node_modules` holds
 * the package, `pulsechain-validator-analytics`, as a link to the repo, so
 * the example imports it by its name, through its `exports`, as a project
 * that installed it from npm's registry does. The address lookup reads the
 * `config.json` beside its code,
 * which the run is handed, naming the stand-in, through
 * crypto-price-fetchers' preload of stand-in settings, with the owner's
 * other settings files empty; the payments calculator reads the
 * `config.json` of the folder the example runs in, which the test writes.
 * The stand-in's genesis is midnight UTC on 31 December 2025.
 */

import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { eip55 } from "crypto-price-fetchers/lib/repo-checks";
import { standInSettings } from "crypto-price-fetchers/lib/stand-in-settings";
import { NOT_SET } from "../fetch-execution-address/execution-address.js";
import { repoTop, run } from "./helpers/command-line-run.js";
import {
  DAY_COUNTED,
  OTHER,
  paymentsChain,
  paymentsConfig,
} from "./helpers/payments-chain.js";
import { startStandInPulseChain } from "./helpers/stand-in-pulsechain.js";

/** The doc of the tools' use from a program, from the repo's top folder. */
const DOC = "docs/run-programmatically.md";

/** The package's name on npm, which the examples import its modules by. */
const PACKAGE = "pulsechain-validator-analytics";

/** The doc's sections that show no use: its contents, and the install. */
const NOT_USES = Object.freeze(["Table of Contents", "Install"]);

/** The validator the examples name first: its withdrawal credentials, of the 0x01 kind, name an address. */
const NAMED = Object.freeze({
  index: 12345,
  pubkey: `0x${"c5".repeat(48)}`,
  withdrawalCredentials: `0x01${"0".repeat(22)}${"cc".repeat(20)}`,
});

/** The validator the examples name second: its credentials, of the 0x00 kind, name none. */
const UNSET = Object.freeze({
  index: 12346,
  pubkey: `0x${"d6".repeat(48)}`,
  withdrawalCredentials: `0x00${"ab".repeat(31)}`,
});

/** The address the first validator's withdrawals go to. */
const ADDRESS = `0x${"cc".repeat(20)}`;

/** A day, in seconds. */
const DAY_SECONDS = 86400;

/** The temp folders the examples ran in, removed after the tests. */
const folders = [];

after(() => {
  for (const folder of folders)
    fs.rmSync(folder, { recursive: true, force: true });
});

/**
 * Each use the doc shows, by its section's heading, with the blocks of
 * JavaScript it holds.
 *
 * @returns {Map<string, string[]>} Each heading, with the code of each block under it
 */
function examples() {
  const text = fs.readFileSync(path.join(repoTop(), DOC), "utf8");
  const found = new Map();
  for (const part of text.split("\n## ").slice(1)) {
    const [heading] = part.split("\n");
    if (NOT_USES.includes(heading)) continue;
    const blocks = [...part.matchAll(/```js\n([\s\S]*?)```/g)].map(
      (match) => match[1],
    );
    found.set(heading, blocks);
  }
  return found;
}

/**
 * The commands of the doc's install, each line of the one block of bash
 * its section Install holds.
 *
 * @returns {string[]} Each command, as written
 */
function installCommands() {
  const text = fs.readFileSync(path.join(repoTop(), DOC), "utf8");
  const install = text
    .split("\n## ")
    .find((part) => part.startsWith("Install\n"));
  assert.ok(install !== undefined, "the doc has no section Install");
  const blocks = [...install.matchAll(/```bash\n([\s\S]*?)```/g)];
  assert.equal(blocks.length, 1, "Install holds one block of bash");
  return blocks[0][1].split("\n").filter((line) => line !== "");
}

/**
 * The code of the one block of a use the doc shows.
 *
 * @param {string} heading - The use's heading
 * @returns {string} The block's code
 */
function exampleCode(heading) {
  const blocks = examples().get(heading);
  assert.ok(blocks !== undefined, `the doc shows no use "${heading}"`);
  return blocks[0];
}

/**
 * The imports of a block of code: each with the module it names, as
 * written, and the names it takes.
 *
 * @param {string} code - The code
 * @returns {Array<{specifier: string, names: string[]}>} Each import
 */
function namedImports(code) {
  return [...code.matchAll(/^import \{([^}]*)\} from "([^"]+)";$/gm)].map(
    ([, names, specifier]) => ({
      specifier,
      names: names
        .split(",")
        .map((name) => name.trim())
        .filter((name) => name !== ""),
    }),
  );
}

/**
 * Runs an example as pasted, in a temp folder whose `node_modules` holds
 * the package as a link to the repo, with the settings given.
 *
 * @param {string} heading - The use's heading
 * @param {{payments: (Object|undefined), lookup: (Object|undefined)}} settings - The payments calculator's config.json in the folder, and the address lookup's beside its code
 * @returns {Promise<{code: number, stdout: string, stderr: string}>} How it ended
 */
async function runExample(heading, { payments, lookup }) {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), "pva-programmatic-"));
  folders.push(folder);
  fs.mkdirSync(path.join(folder, "node_modules"));
  fs.symlinkSync(repoTop(), path.join(folder, "node_modules", PACKAGE), "dir");
  fs.writeFileSync(path.join(folder, "example.mjs"), exampleCode(heading));
  if (payments !== undefined)
    fs.writeFileSync(
      path.join(folder, "config.json"),
      JSON.stringify(payments),
    );
  return run(path.join(folder, "example.mjs"), [], folder, {
    ...standInSettings({
      [path.join(repoTop(), "fetch-execution-address", "config.json")]:
        JSON.stringify(lookup ?? {}),
      [path.join(repoTop(), "get-validator-payments", "config.json")]: "{}",
      [path.join(repoTop(), "config.json")]: "{}",
    }),
  });
}

/**
 * The totals an example printed last, as JSON, after the calculator's
 * progress.
 *
 * @param {string} stdout - What it printed
 * @returns {Object} The totals
 */
function totalsPrinted(stdout) {
  return JSON.parse(stdout.slice(stdout.lastIndexOf("\n{\n") + 1));
}

/**
 * A withdrawal to the first validator's address.
 *
 * @param {number} pls - The amount, in PLS
 * @returns {Object} The block that pays it, proposed by another validator
 */
function paying(pls) {
  return {
    proposer: OTHER.index,
    withdrawals: [
      {
        validator_index: String(NAMED.index),
        amount: String(pls * 1000000000),
        address: ADDRESS,
      },
    ],
  };
}

describe("docs/run-programmatically.md", () => {
  it("Install: makes the folder's package.json, overrides the ws that ethers names with the range the repo's own package.json overrides it with, so npm reports no advisory of the ws the repo moved past, then installs the package by its name", () => {
    const { overrides } = JSON.parse(
      fs.readFileSync(path.join(repoTop(), "package.json"), "utf8"),
    );
    assert.deepEqual(Object.keys(overrides), ["ethers"]);
    assert.deepEqual(Object.keys(overrides.ethers), ["ws"]);
    assert.deepEqual(installCommands(), [
      "npm init -y",
      `npm pkg set "overrides.ethers.ws=${overrides.ethers.ws}"`,
      `npm install ${PACKAGE}`,
    ]);
  });

  it("shows each use in one block of JavaScript, which imports only from the package, only the subpaths its exports names, and only the names those modules export", async () => {
    const { exports: exported } = JSON.parse(
      fs.readFileSync(path.join(repoTop(), "package.json"), "utf8"),
    );
    const uses = examples();
    assert.deepEqual(
      [...uses.keys()],
      [
        "Execution Addresses",
        "Payments Over a Period",
        "A Period in a Time Zone",
      ],
    );
    for (const [heading, blocks] of uses) {
      assert.equal(blocks.length, 1, heading);
      const imports = namedImports(blocks[0]);
      assert.ok(imports.length > 0, heading);
      for (const { specifier, names } of imports) {
        assert.ok(
          specifier.startsWith(`${PACKAGE}/`),
          `${heading}: ${specifier} is not the package's`,
        );
        const subpath = `.${specifier.slice(PACKAGE.length)}`;
        assert.ok(
          Object.hasOwn(exported, subpath),
          `${heading}: the package exports no ${subpath}`,
        );
        const module = await import(specifier);
        for (const name of names)
          assert.ok(
            name in module,
            `${heading}: ${specifier} exports no ${name}`,
          );
      }
    }
  });

  it("Execution Addresses: prints each validator's execution address, in EIP-55's form, and NOT_SET's words for one whose credentials name none, from the beacon api of the address lookup's config.json", async () => {
    const standIn = await startStandInPulseChain(
      paymentsChain({ validators: [NAMED, UNSET] }),
    );
    try {
      const ended = await runExample("Execution Addresses", {
        lookup: { beacon_url: standIn.beaconUrl },
      });
      assert.equal(ended.code, 0, ended.stderr);
      assert.equal(
        ended.stdout,
        `12345: ${eip55(ADDRESS)}\n12346: ${NOT_SET}\n`,
      );
    } finally {
      await standIn.close();
    }
  });

  it("Payments Over a Period: prints the totals of 1 January 2026 in UTC, from its first second to its last, with the settings of the config.json in the folder it runs in", async () => {
    // Hour-long slots: 1 January 2026 is slots 24 to 47, and slot 48 is the next day
    const standIn = await startStandInPulseChain(
      paymentsChain({
        validators: [NAMED, OTHER],
        blocks: { 24: paying(1), 47: paying(2), 48: paying(4) },
      }),
    );
    try {
      const ended = await runExample("Payments Over a Period", {
        payments: paymentsConfig(standIn),
      });
      assert.equal(ended.code, 0, ended.stderr);
      assert.deepEqual(totalsPrinted(ended.stdout), {
        periodOver: true,
        blocksCounted: DAY_COUNTED,
        consensus: { [eip55(ADDRESS)]: "3" },
        execution: {},
      });
    } finally {
      await standIn.close();
    }
  });

  it("A Period in a Time Zone: prints New York's 2026, from 05:00:00 UTC on 1 January 2026 to 04:59:59 UTC on 1 January 2027, and its totals, a payment at midnight UTC on 1 January 2027, 19:00 in New York, among them, and one at midnight UTC on 1 January 2026 not", async () => {
    // Day-long slots from genesis, 31 December 2025: slot 1 is midnight UTC
    // on 1 January 2026, 19:00 on 31 December 2025 in New York, and slot
    // 366 is midnight UTC on 1 January 2027
    const standIn = await startStandInPulseChain(
      paymentsChain({
        validators: [NAMED, OTHER],
        blocks: { 1: paying(1), 2: paying(2), 366: paying(4) },
      }),
    );
    try {
      const ended = await runExample("A Period in a Time Zone", {
        payments: {
          ...paymentsConfig(standIn),
          slot_interval_seconds: DAY_SECONDS,
        },
      });
      assert.equal(ended.code, 0, ended.stderr);
      assert.ok(
        ended.stdout.startsWith(
          "2026 in America/New_York: 2026-01-01T05:00:00.000Z through 2027-01-01T04:59:59.000Z\n",
        ),
        ended.stdout,
      );
      // Slot 2, midnight UTC on 2 January 2026, is the first at or after
      // the period's first second, and slot 366 the last at or before its last
      assert.deepEqual(totalsPrinted(ended.stdout), {
        periodOver: true,
        blocksCounted: {
          firstSlot: 2,
          lastSlot: 366,
          firstSlotTime: "2026-01-02T00:00:00Z",
          lastSlotTime: "2027-01-01T00:00:00Z",
        },
        consensus: { [eip55(ADDRESS)]: "6" },
        execution: {},
      });
    } finally {
      await standIn.close();
    }
  });
});
