/**
 * Tests of the period the payments calculator's command line counts, run
 * as its owner runs it, in a child process, against a stand-in beacon node
 * and rpc endpoint served on this computer
 * (`helpers/stand-in-pulsechain.js`): `--start` and `--end`, each a date
 * and a time, read in the time zone `--tz` names, or `timezone` in the
 * settings, or this computer's, and the period printed in that zone and
 * in UTC; and a run whose output's reader stops reading.
 * @module test/command-line-period.test
 *
 * The calculator reads the user's config.json in the folder of the user's
 * own files, which `XDG_CONFIG_HOME` names, so each run is handed a temp
 * folder of the test's own there, removed afterwards, which holds a
 * config.json that names the stand-in (`ownSettingsIn`). The stand-in's slots are an hour
 * long, from genesis at 2025-12-31 00:00:00 UTC, so a slot's number is the
 * hours since then: 2026-01-01 00:00:00 UTC is slot 24. A run's
 * environment sets TZ, the computer's time zone as Node reads it, when the
 * test needs one.
 */

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  END,
  OURS,
  paymentsChain,
  paymentsConfig,
  START,
} from "./helpers/payments-chain.js";
import { startStandInPulseChain } from "./helpers/stand-in-pulsechain.js";
import {
  cloneFilesHidden,
  ownSettingsIn,
  repoTop,
  run,
  userSettingsFile,
} from "./helpers/command-line-run.js";

/** The payments calculator's command line: its start file in bin/end-user/. */
const PAYMENTS = path.join(
  repoTop(),
  "bin",
  "end-user",
  "get-validator-payments.js",
);

/**
 * The slots from one to another, both counted.
 *
 * @param {number} first - The first
 * @param {number} last - The last
 * @returns {number[]} The slots
 */
function slotsFrom(first, last) {
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

describe("bin/end-user/get-validator-payments.js, its period, its time zone and a reader that stops", () => {
  let standIn;
  let folder;

  before(async () => {
    standIn = await startStandInPulseChain(paymentsChain());
    folder = fs.mkdtempSync(path.join(os.tmpdir(), "pva-payments-period-"));
  });

  after(async () => {
    if (standIn !== undefined) await standIn.close();
    if (folder !== undefined)
      fs.rmSync(folder, { recursive: true, force: true });
  });

  /**
   * Runs the calculator with the settings of the user's config.json, in
   * the test's folder, some changed, its answers kept apart from those of
   * the runs before.
   *
   * @param {string[]} args - The arguments
   * @param {{env: (Object<string, string>|undefined), settings: (Object|undefined)}} [more] - More of the environment, such as TZ, and the settings changed, such as timezone
   * @returns {Promise<{code: number, stdout: string, stderr: string, slots: number[]}>} How it ended, and the slots it asked for, in order
   */
  async function runWith(args, { env, settings } = {}) {
    const own = ownSettingsIn(folder, {
      "get-validator-payments": JSON.stringify({
        ...paymentsConfig(standIn),
        ...settings,
      }),
    });
    standIn.asked.length = 0;
    const ended = await run(PAYMENTS, args, undefined, { ...env, ...own });
    const slots = standIn.asked
      .filter((asked) => asked.includes("/eth/v1/beacon/blocks/"))
      .map((asked) => Number(asked.split("/").pop()))
      .sort((a, b) => a - b);
    return { ...ended, slots };
  }

  /**
   * Runs the calculator over the tests' day, 2026-01-01, from 00:00:00 to
   * 23:59:59.
   *
   * @param {string[]} more - The arguments after --ids, --start and --end
   * @param {{env: (Object<string, string>|undefined), settings: (Object|undefined)}} [options] - As `runWith` takes them
   * @returns {Promise<{code: number, stdout: string, stderr: string, slots: number[]}>} As `runWith` gives it
   */
  function runOverTheDay(more, options) {
    return runWith(
      ["--ids", String(OURS.index), "--start", START, "--end", END, ...more],
      options,
    );
  }

  it("reads --start and --end in this computer's time zone when --tz and timezone name none, and prints the period in it and in UTC", async () => {
    // Midnight in New York is 05:00 UTC in winter: slot 29 of the stand-in
    const ended = await runOverTheDay([], { env: { TZ: "America/New_York" } });
    assert.equal(ended.code, 0, ended.stderr);
    assert.ok(
      ended.stdout.includes(
        "Counting from 2026-01-01 00:00:00 through 2026-01-01 23:59:59, America/New_York time, which is 2026-01-01 05:00:00 through 2026-01-02 04:59:59 UTC.\n",
      ),
      ended.stdout,
    );
    assert.deepEqual(ended.slots, slotsFrom(29, 52));
  });

  it("reads them in the time zone --tz names, in any letter case, in place of this computer's", async () => {
    // Midnight in Tokyo is 15:00 UTC the day before: slot 15
    const ended = await runOverTheDay(["--tz", "asia/tokyo"], {
      env: { TZ: "America/New_York" },
    });
    assert.equal(ended.code, 0, ended.stderr);
    assert.ok(
      ended.stdout.includes(
        "Asia/Tokyo time, which is 2025-12-31 15:00:00 through 2026-01-01 14:59:59 UTC.\n",
      ),
      ended.stdout,
    );
    assert.deepEqual(ended.slots, slotsFrom(15, 38));
  });

  it("reads them in timezone of the user's config.json when --tz is not given, in place of this computer's, and in --tz's zone when it is", async () => {
    const settings = { timezone: "asia/tokyo" };
    const env = { TZ: "America/New_York" };
    const set = await runOverTheDay([], { env, settings });
    assert.equal(set.code, 0, set.stderr);
    assert.ok(set.stdout.includes(", Asia/Tokyo time, which is"), set.stdout);
    assert.deepEqual(set.slots, slotsFrom(15, 38));
    const typed = await runOverTheDay(["--tz", "UTC"], { env, settings });
    assert.equal(typed.code, 0, typed.stderr);
    assert.deepEqual(typed.slots, slotsFrom(24, 47));
  });

  it("refuses a timezone in the user's config.json that is no time zone named in full, such as EST, naming it and the file, before it asks anything", async () => {
    const ended = await runOverTheDay(["--tz", "UTC"], {
      settings: { timezone: "EST" },
    });
    assert.equal(ended.code, 1);
    assert.deepEqual(standIn.asked, []);
    assert.ok(
      ended.stderr.includes(
        `${userSettingsFile(folder, "get-validator-payments")} → timezone must be a time zone named in full, such as America/New_York, or UTC, or null for this computer's time zone; it is "EST"`,
      ),
      ended.stderr,
    );
  });

  it("refuses a --tz that is no time zone named in full, such as EST, naming it, before it asks anything", async () => {
    const ended = await runOverTheDay(["--tz", "EST"]);
    assert.equal(ended.code, 1);
    assert.deepEqual(standIn.asked, []);
    assert.match(
      ended.stderr,
      /option '--tz <zone>' argument 'EST' is invalid\. Not a time zone named in full, such as America\/New_York or Europe\/London, or UTC\./,
    );
  });

  it("stops, saying how to name a zone, with the full path of the user's config.json, when this computer's time zone cannot be read, from a TZ that names no zone or one set empty, and neither --tz nor timezone names one", async () => {
    for (const tz of ["Mars/Olympus_Mons", ""]) {
      const ended = await runOverTheDay([], { env: { TZ: tz } });
      assert.equal(ended.code, 1, tz);
      assert.deepEqual(standIn.asked, []);
      assert.equal(
        ended.stderr,
        `error: this computer's time zone cannot be read; name one with --tz, such as --tz America/New_York, or with timezone in ${userSettingsFile(folder, "get-validator-payments")}.\n`,
      );
    }
  });

  it("refuses --start 2026-02-30 00:00:00, a day the calendar does not have, naming --start, before it asks anything", async () => {
    const ended = await runWith([
      ...["--ids", String(OURS.index)],
      ...["--start", "2026-02-30 00:00:00", "--end", "2026-03-05 00:00:00"],
    ]);
    assert.equal(ended.code, 1);
    assert.deepEqual(standIn.asked, []);
    assert.match(
      ended.stderr,
      /option '--start <date-time>' argument '2026-02-30 00:00:00' is invalid/,
    );
  });

  it("refuses a date without its time, as a shell passes a date and time typed without quotes, saying how to write it, before it asks anything", async () => {
    // The shell splits --start 2026-01-01 00:00:00 into two words
    const ended = await runWith([
      ...["--ids", String(OURS.index), "--start", "2026-01-01", "00:00:00"],
      ...["--end", END],
    ]);
    assert.equal(ended.code, 1);
    assert.deepEqual(standIn.asked, []);
    assert.ok(
      ended.stderr.includes(
        `option '--start <date-time>' argument '2026-01-01' is invalid. Not a date and time of the calendar written "YYYY-MM-DD HH:MM:SS" on the 24-hour clock, such as "2026-12-31 23:59:59", in quotes, since it holds a space.`,
      ),
      ended.stderr,
    );
  });

  it("refuses a time the zone's clocks skip, or show twice, naming its option, before it asks anything", async () => {
    for (const [start, end, refused] of [
      [
        "2026-03-08 02:30:00",
        "2026-03-09 00:00:00",
        "option '--start <date-time>' argument '2026-03-08 02:30:00' is invalid. It is a time America/New_York's clocks skip, as they go forward; give one they show.",
      ],
      [
        "2026-11-01 00:00:00",
        "2026-11-01 01:30:00",
        "option '--end <date-time>' argument '2026-11-01 01:30:00' is invalid. It is a time America/New_York's clocks show twice, as they go back; give one they show once, or the moment in UTC, with --tz UTC.",
      ],
    ]) {
      const ended = await runWith([
        ...["--ids", String(OURS.index), "--start", start, "--end", end],
        ...["--tz", "America/New_York"],
      ]);
      assert.equal(ended.code, 1);
      assert.deepEqual(standIn.asked, []);
      assert.ok(ended.stderr.includes(refused), ended.stderr);
    }
  });

  it("refuses a --start after --end, naming it, before it asks anything", async () => {
    const start = "2026-01-02 00:00:00";
    const ended = await runWith([
      ...["--ids", String(OURS.index), "--start", start],
      ...["--end", "2026-01-01 23:59:59", "--tz", "UTC"],
    ]);
    assert.equal(ended.code, 1);
    assert.deepEqual(standIn.asked, []);
    assert.ok(
      ended.stderr.includes(
        `option '--start <date-time>' argument '${start}' is invalid. It must not come after --end's, 2026-01-01 23:59:59.`,
      ),
      ended.stderr,
    );
  });

  it("ends with exit code 1 when the program reading its output stops reading before the totals reach it", async () => {
    const own = ownSettingsIn(folder, {
      "get-validator-payments": JSON.stringify(paymentsConfig(standIn)),
    });
    const code = await new Promise((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [
          ...[PAYMENTS, "--ids", String(OURS.index), "--start", START],
          ...["--end", END, "--tz", "UTC"],
        ],
        {
          cwd: folder,
          env: { ...process.env, ...cloneFilesHidden(), ...own },
          stdio: ["ignore", "pipe", "ignore"],
        },
      );
      // The reader takes the first line and stops, as head -1 does
      child.stdout.once("data", () => child.stdout.destroy());
      child.on("error", reject);
      child.on("exit", (exitCode) => resolve(exitCode));
    });
    assert.equal(code, 1);
  });
});
