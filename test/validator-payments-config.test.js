/**
 * Tests of the payments calculator's settings, `readConfig`
 * (`get-validator-payments/fetch-validator-payments.js`): the shipped
 * defaults, `config-example.json`, with a `config.json` laid over them,
 * each checked against its JSON Schema before the calculator takes a
 * setting. The settings files are written in a temp folder of the test's
 * own, removed afterwards.
 * @module test/validator-payments-config.test
 */

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { readConfig } from "../get-validator-payments/fetch-validator-payments.js";
import { paymentsConfig } from "./helpers/payments-chain.js";

/** The shipped defaults, as committed. */
const SHIPPED = JSON.parse(
  fs.readFileSync(
    new URL("../get-validator-payments/config-example.json", import.meta.url),
    "utf8",
  ),
);

describe("readConfig", () => {
  let folder;

  before(() => {
    folder = fs.mkdtempSync(
      path.join(os.tmpdir(), "pulsechain-validator-analytics-test-config-"),
    );
  });

  after(() => {
    fs.rmSync(folder, { recursive: true, force: true });
  });

  it("reads the settings from a config.json that holds to its schema", () => {
    const file = path.join(folder, "config.json");
    const settings = {
      ...paymentsConfig({
        beaconUrl: "http://127.0.0.1:1/beacon",
        rpcUrl: "http://127.0.0.1:1",
      }),
      request_timeout_ms: 500,
    };
    fs.writeFileSync(file, JSON.stringify(settings));
    assert.deepEqual(readConfig(file), settings);
  });

  it("takes each setting a config.json leaves out from the shipped defaults", () => {
    const file = path.join(folder, "concurrency.json");
    fs.writeFileSync(file, JSON.stringify({ concurrency: 4 }));
    assert.deepEqual(readConfig(file), { ...SHIPPED, concurrency: 4 });
  });

  it("runs on the shipped defaults when there is no config.json", () => {
    assert.deepEqual(readConfig(path.join(folder, "none.json")), SHIPPED);
  });

  it("refuses shipped defaults that leave a setting out, naming it", () => {
    const { request_timeout_ms: left, ...rest } = SHIPPED;
    assert.equal(typeof left, "number");
    const shippedFile = path.join(folder, "config-example.json");
    fs.writeFileSync(shippedFile, JSON.stringify(rest));
    assert.throws(
      () => readConfig(path.join(folder, "none.json"), shippedFile),
      {
        message:
          "get-validator-payments/config-example.json → request_timeout_ms is missing",
      },
    );
  });

  it("refuses a config.json with a key no setting has, or a value of the wrong kind, listing every problem, each naming the file it read, here one a program named in config.json's place", () => {
    const file = path.join(folder, "wrong.json");
    const settings = {
      ...paymentsConfig({
        beaconUrl: "http://127.0.0.1:1/beacon",
        rpcUrl: "http://127.0.0.1:1",
      }),
      rpcUrl: "http://127.0.0.1:1",
      retry_delay_ms: -1,
      request_timeout_ms: 2.5,
    };
    fs.writeFileSync(file, JSON.stringify(settings));
    assert.throws(() => readConfig(file), {
      message: [
        `${file} → rpcUrl is not a setting this tool reads`,
        `${file} → retry_delay_ms must be a whole number of milliseconds from 0 to 536870911, so its longest wait, 4 times it, is one Node's timers keep; it is -1`,
        `${file} → request_timeout_ms must be a whole number of milliseconds from 1 to 2147483647, the longest Node's timers keep; it is 2.5`,
      ].join("\n"),
    });
  });

  it("refuses a time limit or a wait Node's timers cannot keep: more than 2147483647 milliseconds, the longest wait included", () => {
    const settings = paymentsConfig({
      beaconUrl: "http://127.0.0.1:1",
      rpcUrl: "http://127.0.0.1:1",
    });
    for (const [key, words] of [
      [
        "request_timeout_ms",
        /request_timeout_ms must be a whole number of milliseconds from 1 to 2147483647/,
      ],
      [
        "retry_delay_ms",
        /retry_delay_ms must be a whole number of milliseconds from 0 to 536870911/,
      ],
    ]) {
      const file = path.join(folder, `${key}.json`);
      fs.writeFileSync(
        file,
        JSON.stringify({ ...settings, [key]: 3000000000 }),
      );
      assert.throws(() => readConfig(file), { message: words });
    }
  });

  it("takes a timezone named in full, in any letter case, UTC, or null, for this computer's, and refuses any other, an abbreviation such as EST among them", () => {
    const file = path.join(folder, "time-zone.json");
    for (const zone of ["America/New_York", "america/new_york", "UTC", null]) {
      fs.writeFileSync(file, JSON.stringify({ timezone: zone }));
      assert.equal(readConfig(file).timezone, zone);
    }
    for (const zone of ["EST", "+05:00", "Mars/Olympus_Mons", "", 5]) {
      fs.writeFileSync(file, JSON.stringify({ timezone: zone }));
      assert.throws(() => readConfig(file), {
        message: `${file} → timezone must be a time zone named in full, such as America/New_York, or UTC, or null for this computer's time zone; it is ${JSON.stringify(zone)}`,
      });
    }
  });

  it("refuses missing shipped defaults, naming the file", () => {
    assert.throws(
      () =>
        readConfig(
          path.join(folder, "none.json"),
          path.join(folder, "no-example.json"),
        ),
      /^Error: Cannot read \S*no-example\.json: ENOENT/,
    );
  });

  it("reads the settings shipped with the tool, with PulseChain's 10-second slots, its 32 slots an epoch and its stake of 32,000,000 PLS", () => {
    /*-
     *  PulseChain's beacon chain sets SECONDS_PER_SLOT to 10, and each
     *  block from genesis on carries the time that 10-second slots predict;
     *  it sets SLOTS_PER_EPOCH to 32, and MAX_EFFECTIVE_BALANCE to
     *  32,000,000,000,000,000 gwei, 32,000,000 PLS.
     */
    const config = readConfig(path.join(folder, "none.json"));
    assert.equal(config.slot_interval_seconds, 10);
    assert.equal(config.gwei_to_pls, 1000000000);
    assert.equal(config.slots_per_epoch, 32);
    assert.equal(config.max_effective_balance, 32000000);
  });
});
