/**
 * Tests of the execution address lookup
 * (`fetch-execution-address/execution-address.js`), run against a stand-in
 * beacon node served on this computer (`helpers/stand-in-pulsechain.js`),
 * so they ask nothing outside it.
 * @module test/execution-address.test
 */

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  executionAddressOf,
  fetchValidatorExecutionAddress,
  NOT_SET,
  readSettings,
  readShippedSettings,
} from "../fetch-execution-address/execution-address.js";
import { startStandInPulseChain } from "./helpers/stand-in-pulsechain.js";

/** The lookup's shipped defaults, as committed. */
const SHIPPED = JSON.parse(
  fs.readFileSync(
    new URL("../fetch-execution-address/config-example.json", import.meta.url),
    "utf8",
  ),
);

/** The address the first validator's credentials name, in EIP-55's mixed case. */
const ADDRESS_NAMED = "0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC";

/** A validator whose withdrawal credentials name an address, and one whose name none. */
const WITH_ADDRESS = {
  index: 12,
  pubkey: `0x${"c1".repeat(48)}`,
  withdrawalCredentials: `0x01${"0".repeat(22)}${"cc".repeat(20)}`,
};
const WITHOUT_ADDRESS = {
  index: 13,
  pubkey: `0x${"d1".repeat(48)}`,
  withdrawalCredentials: `0x00${"dd".repeat(31)}`,
};

describe("executionAddressOf", () => {
  it("reads the address 0x01 withdrawal credentials name: their last 20 bytes, in EIP-55's mixed case", () => {
    assert.equal(
      executionAddressOf(WITH_ADDRESS.withdrawalCredentials),
      ADDRESS_NAMED,
    );
  });

  it("reads the address that withdrawal credentials of the 0x02 kind name", () => {
    assert.equal(
      executionAddressOf(`0x02${"0".repeat(22)}${"aa".repeat(20)}`),
      "0xaAaAaAaaAaAaAaaAaAAAAAAAAaaaAaAaAaaAaaAa",
    );
  });

  it("reads no address from 0x00 withdrawal credentials", () => {
    assert.equal(
      executionAddressOf(WITHOUT_ADDRESS.withdrawalCredentials),
      null,
    );
  });
});

describe("fetchValidatorExecutionAddress", () => {
  let standIn;

  before(async () => {
    standIn = await startStandInPulseChain({
      validators: [WITH_ADDRESS, WITHOUT_ADDRESS],
    });
  });

  after(async () => {
    await standIn.close();
  });

  it("looks up each validator, by index or public key, at the finalized state", async () => {
    const results = await fetchValidatorExecutionAddress(
      [String(WITH_ADDRESS.index), WITHOUT_ADDRESS.pubkey],
      standIn.beaconUrl,
      { timeoutMs: SHIPPED.request_timeout_ms },
    );
    assert.deepEqual(results, {
      [WITH_ADDRESS.index]: ADDRESS_NAMED,
      [WITHOUT_ADDRESS.pubkey]: NOT_SET,
    });
    assert.ok(
      standIn.asked.includes(
        `/beacon-api/eth/v1/beacon/states/finalized/validators/${WITHOUT_ADDRESS.pubkey}`,
      ),
    );
  });

  it("gives the error in place of an address for a validator it cannot look up, and still looks up the rest", async () => {
    const results = await fetchValidatorExecutionAddress(
      ["999", String(WITH_ADDRESS.index)],
      standIn.beaconUrl,
      { timeoutMs: SHIPPED.request_timeout_ms },
    );
    assert.deepEqual(results, {
      999: "Error: HTTP error! Status: 404 for validator ID: 999",
      [WITH_ADDRESS.index]: ADDRESS_NAMED,
    });
  });
});

describe("the lookup's settings", () => {
  let folder;

  before(() => {
    folder = fs.mkdtempSync(
      path.join(os.tmpdir(), "pulsechain-validator-analytics-lookup-"),
    );
  });

  after(() => {
    fs.rmSync(folder, { recursive: true, force: true });
  });

  /**
   * Writes a settings file of the test's own.
   *
   * @param {string} name - The file's name
   * @param {string} text - What it holds
   * @returns {string} Its path
   */
  function write(name, text) {
    const file = path.join(folder, name);
    fs.writeFileSync(file, text);
    return file;
  }

  it("ship PulseChain's own beacon api, and 30 seconds for a lookup, as the payments calculator gives a request, in config-example.json, read as the shipped defaults", () => {
    assert.deepEqual(readShippedSettings(), {
      beacon_url: "https://rpc-beacon.pulsechain.com",
      request_timeout_ms: 30000,
    });
    assert.deepEqual(readShippedSettings(), SHIPPED);
  });

  it("take the shipped beacon api when there is no config.json, and config.json's in its place", () => {
    assert.deepEqual(
      readSettings(SHIPPED, path.join(folder, "none.json")),
      SHIPPED,
    );
    const own = write(
      "config.json",
      JSON.stringify({ beacon_url: "http://localhost:5052" }),
    );
    assert.deepEqual(readSettings(SHIPPED, own), {
      ...SHIPPED,
      beacon_url: "http://localhost:5052",
    });
  });

  it("refuse shipped defaults that leave a setting out, and a config.json with a key no setting has or a value of the wrong kind, listing every problem", () => {
    assert.throws(
      () => readShippedSettings(write("config-example.json", "{}")),
      {
        message: [
          "fetch-execution-address/config-example.json → beacon_url is missing",
          "fetch-execution-address/config-example.json → request_timeout_ms is missing",
        ].join("\n"),
      },
    );
    const wrong = write(
      "wrong.json",
      JSON.stringify({ beacon_url: "localhost:5052", beaconUrl: "x" }),
    );
    assert.throws(() => readSettings(SHIPPED, wrong), {
      message: [
        "fetch-execution-address/config.json → beaconUrl is not a setting this tool reads",
        'fetch-execution-address/config.json → beacon_url must be an http or https url; it is "localhost:5052"',
      ].join("\n"),
    });
  });
});

describe("fetchValidatorExecutionAddress, against a beacon node that does not answer", () => {
  it("gives up after the time limit it is given, giving the error in place of the address", async () => {
    const standIn = await startStandInPulseChain({
      validators: [WITH_ADDRESS],
      stalled: true,
    });
    try {
      const looked = fetchValidatorExecutionAddress(
        [String(WITH_ADDRESS.index)],
        standIn.beaconUrl,
        { timeoutMs: 500 },
      );
      const stalled = new Promise((resolve) => {
        setTimeout(
          () => resolve("still waiting after 5 seconds"),
          5000,
        ).unref();
      });
      assert.deepEqual(await Promise.race([looked, stalled]), {
        [WITH_ADDRESS.index]:
          "Error: the beacon node gave no answer within 0.5 seconds",
      });
    } finally {
      await standIn.close();
    }
  });
});
