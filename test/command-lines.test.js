/**
 * Tests of the two tools' command lines, run as their owner runs them, in
 * a child process, against a stand-in beacon node and rpc endpoint served
 * on this computer (`helpers/stand-in-pulsechain.js`).
 * @module test/command-lines.test
 *
 * The payments calculator reads config.json from the folder it runs in, so
 * each of its runs is in a temp folder of the test's own, removed
 * afterwards, with a config.json that names the stand-in.
 */

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFile, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import {
  END,
  OTHER,
  OURS,
  paymentsChain,
  paymentsConfig,
  START,
  WITHDRAWAL_ADDRESS,
  WITHDRAWAL_ADDRESS_EIP55,
} from "./helpers/payments-chain.js";
import { startStandInPulseChain } from "./helpers/stand-in-pulsechain.js";
import {
  STAND_IN_SETTINGS_PRELOAD,
  standInSettings,
} from "crypto-price-fetchers/lib/stand-in-settings";

const execFileAsync = promisify(execFile);

/** The two command lines: their start files in bin/end-user/. */
const EXECUTION_ADDRESS = fileURLToPath(
  new URL("../bin/end-user/fetch-execution-address.js", import.meta.url),
);
const PAYMENTS = fileURLToPath(
  new URL("../bin/end-user/get-validator-payments.js", import.meta.url),
);

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/**
 * The owner's settings files a run of a tool from the repo could read,
 * each handed to it empty through crypto-price-fetchers' preload of
 * stand-in settings: the address lookup's `config.json`, beside its files,
 * and the top `config.json`, which the payments calculator reads when it
 * runs in the repo's top folder. A run in a temp folder of the test's own
 * reads the `config.json` the test writes there.
 */
const NO_OWN_SETTINGS = Object.freeze(
  standInSettings({
    [path.join(REPO_TOP, "fetch-execution-address", "config.json")]: "{}",
    [path.join(REPO_TOP, "config.json")]: "{}",
  }),
);

/**
 * Runs a tool's start file with `--help` as a checkout runs it after
 * `npm ci` in the tool's folder alone: from a copy of the start file in the
 * `bin/end-user/` of a temp folder, beside links to the tool's folder and to
 * `lib/`, the code both tools share, with no packages of the top folder's
 * to resolve from. `--preserve-symlinks` keeps the links' paths, so the
 * tool's modules look for packages in the tool's folder, through the link,
 * and in no folder of the repo. The tool reads the owner's settings files
 * empty (`NO_OWN_SETTINGS`), though it reads them through a link.
 *
 * @param {string} startFile - The start file's name in `bin/end-user/`
 * @param {string} toolFolder - The tool's folder, from the repo's top
 * @returns {import('node:child_process').SpawnSyncReturns<string>} The run
 */
function helpWithToolPackagesOnly(startFile, toolFolder) {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), "pva-start-file-"));
  const links = [path.join(top, toolFolder), path.join(top, "lib")];
  try {
    fs.writeFileSync(path.join(top, "package.json"), '{"type":"module"}\n');
    fs.mkdirSync(path.join(top, "bin", "end-user"), { recursive: true });
    fs.copyFileSync(
      path.join(REPO_TOP, "bin", "end-user", startFile),
      path.join(top, "bin", "end-user", startFile),
    );
    fs.symlinkSync(path.join(REPO_TOP, toolFolder), links[0], "dir");
    fs.symlinkSync(path.join(REPO_TOP, "lib"), links[1], "dir");
    return spawnSync(
      process.execPath,
      [
        "--preserve-symlinks",
        "--import",
        STAND_IN_SETTINGS_PRELOAD,
        path.join(top, "bin", "end-user", startFile),
        "--help",
      ],
      {
        cwd: top,
        env: { ...process.env, ...NO_OWN_SETTINGS },
        encoding: "utf8",
        timeout: 30000,
      },
    );
  } finally {
    for (const link of links) if (fs.existsSync(link)) fs.unlinkSync(link);
    fs.rmSync(top, { recursive: true, force: true });
  }
}

/** The address lookup's folder, and its shipped defaults, as committed. */
const LOOKUP_FOLDER = path.join(REPO_TOP, "fetch-execution-address");

/**
 * The address lookup's shipped defaults as committed, with a beacon api of
 * the test's own, which no code holds, so a help that shows it shows the
 * default read from config-example.json.
 */
const MOVED_LOOKUP_SHIPPED = Object.freeze({
  ...JSON.parse(
    fs.readFileSync(path.join(LOOKUP_FOLDER, "config-example.json"), "utf8"),
  ),
  beacon_url: "https://beacon.moved.example",
});

/**
 * Tells whether a help shows a default, wherever commander wraps the
 * help's lines.
 *
 * @param {string} help - The help
 * @param {string} value - The default, as commander writes it, such as '"http://localhost:5052"'
 * @returns {boolean} Whether it shows `(default: <value>)`
 */
function showsDefault(help, value) {
  return help.replace(/\s+/g, " ").includes(`(default: ${value})`);
}

/**
 * Runs a copy of the address lookup with settings files of the test's
 * own. The lookup reads the files beside its own files, files of the
 * repo, so the copy is its code, package.json and committed
 * config-example.json, in a temp folder, beside a link to `lib/`, with a
 * link to its `node_modules`, and the files given written into it.
 *
 * @param {Object<string, string>} files - The text of each settings file to write into the copy, by name
 * @param {string[]} args - The arguments
 * @returns {import('node:child_process').SpawnSyncReturns<string>} The run
 */
function runLookupCopy(files, args) {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), "pva-lookup-"));
  const copy = path.join(top, "fetch-execution-address");
  const links = [path.join(copy, "node_modules"), path.join(top, "lib")];
  try {
    fs.mkdirSync(copy);
    for (const file of fs.readdirSync(LOOKUP_FOLDER)) {
      if (/\.js$|^package\.json$|^config-example\.json$/.test(file))
        fs.copyFileSync(path.join(LOOKUP_FOLDER, file), path.join(copy, file));
    }
    for (const [name, text] of Object.entries(files))
      fs.writeFileSync(path.join(copy, name), text);
    fs.symlinkSync(path.join(LOOKUP_FOLDER, "node_modules"), links[0], "dir");
    fs.symlinkSync(path.join(REPO_TOP, "lib"), links[1], "dir");
    return spawnSync(
      process.execPath,
      [path.join(copy, "fetch-execution-address.js"), ...args],
      { cwd: top, encoding: "utf8", timeout: 30000 },
    );
  } finally {
    for (const link of links) if (fs.existsSync(link)) fs.unlinkSync(link);
    fs.rmSync(top, { recursive: true, force: true });
  }
}

/**
 * Runs a command line, which reads the owner's settings files empty
 * (`NO_OWN_SETTINGS`).
 *
 * @param {string} script - The command line
 * @param {string[]} args - Its arguments
 * @param {string} [cwd] - The folder it runs in
 * @returns {Promise<{code: number, stdout: string, stderr: string}>} How it ended
 */
async function run(script, args, cwd) {
  try {
    const { stdout, stderr } = await execFileAsync(
      process.execPath,
      ["--import", STAND_IN_SETTINGS_PRELOAD, script, ...args],
      { cwd, env: { ...process.env, ...NO_OWN_SETTINGS }, timeout: 30000 },
    );
    return { code: 0, stdout, stderr };
  } catch (error) {
    return { code: error.code, stdout: error.stdout, stderr: error.stderr };
  }
}

describe("bin/end-user/fetch-execution-address.js", () => {
  let standIn;

  before(async () => {
    standIn = await startStandInPulseChain({ validators: [OURS] });
  });

  after(async () => {
    await standIn.close();
  });

  it("answers --help on stdout, with exit code 0, --beacon-url's default the shipped one, read from config-example.json", () => {
    const ended = runLookupCopy(
      { "config-example.json": JSON.stringify(MOVED_LOOKUP_SHIPPED) },
      ["--help"],
    );
    assert.equal(ended.status, 0, ended.stderr);
    assert.match(ended.stdout, /^Usage: fetch-execution-address \[options\]/);
    assert.match(ended.stdout, /Exit codes:/);
    assert.ok(
      showsDefault(ended.stdout, `"${MOVED_LOOKUP_SHIPPED.beacon_url}"`),
      ended.stdout,
    );
  });

  it("prints each validator's address, in EIP-55's mixed case, from the beacon api --beacon-url names", async () => {
    const ended = await run(EXECUTION_ADDRESS, [
      `--ids=${OURS.index}`,
      `--beacon-url=${standIn.beaconUrl}`,
    ]);
    assert.equal(ended.code, 0, ended.stderr);
    assert.equal(
      ended.stdout,
      `Validator Execution Addresses:\n- ID ${OURS.index}: ${WITHDRAWAL_ADDRESS_EIP55}\n`,
    );
  });

  it("refuses to run without --ids", async () => {
    const ended = await run(EXECUTION_ADDRESS, []);
    assert.equal(ended.code, 1);
    assert.match(ended.stderr, /required option '--ids <ids>' not specified/);
  });

  it("refuses a --beacon-url that is not an http or https url, naming it, before it asks anything", async () => {
    for (const url of ["notaurl", "ftp://example.com"]) {
      const ended = await run(EXECUTION_ADDRESS, [
        `--ids=${OURS.index}`,
        `--beacon-url=${url}`,
      ]);
      assert.equal(ended.code, 1);
      assert.match(
        ended.stderr,
        /option '--beacon-url <url>' argument '.*' is invalid/,
      );
    }
  });

  it("refuses a validator that is neither a public key nor an index", async () => {
    const ended = await run(EXECUTION_ADDRESS, ["--ids=12,0xabc"]);
    assert.equal(ended.code, 1);
    assert.match(
      ended.stderr,
      /Each validator is a public key, 0x and 96 hex digits, or an index/,
    );
  });
});

describe("the address lookup, with a settings file it refuses", () => {
  it("shows the shipped default, read from config-example.json, in --help when config.json is refused, and stops any other run on its problems", () => {
    const refused = { "config.json": '{ "beacon_url": "localhost:5052" }' };
    const help = runLookupCopy(
      {
        ...refused,
        "config-example.json": JSON.stringify(MOVED_LOOKUP_SHIPPED),
      },
      ["--help"],
    );
    assert.equal(help.status, 0, help.stderr);
    assert.ok(
      showsDefault(help.stdout, `"${MOVED_LOOKUP_SHIPPED.beacon_url}"`),
      help.stdout,
    );
    const stopped = runLookupCopy(refused, [`--ids=${OURS.index}`]);
    assert.equal(stopped.status, 1);
    assert.equal(
      stopped.stderr,
      'Error: fetch-execution-address/config.json → beacon_url must be an http or https url; it is "localhost:5052"\n',
    );
  });

  it("gives up on the beacon api after the time limit its settings give, request_timeout_ms, printing the error in the validator's place", async () => {
    const stalled = http.createServer(() => {});
    await new Promise((resolve) => stalled.listen(0, "127.0.0.1", resolve));
    try {
      const ended = runLookupCopy(
        {
          "config.json": JSON.stringify({
            beacon_url: `http://127.0.0.1:${stalled.address().port}`,
            request_timeout_ms: 200,
          }),
        },
        [`--ids=${OURS.index}`],
      );
      assert.equal(ended.status, 0, ended.stderr);
      assert.match(
        ended.stdout,
        /- ID \d+: Error: the beacon node gave no answer within 0\.2 seconds\n/,
      );
    } finally {
      stalled.closeAllConnections();
      await new Promise((resolve) => stalled.close(resolve));
    }
  });

  it("takes config.json's beacon api in place of the shipped one", () => {
    const own = { "config.json": '{ "beacon_url": "http://localhost:5052" }' };
    const help = runLookupCopy(own, ["--help"]);
    assert.equal(help.status, 0, help.stderr);
    assert.ok(
      showsDefault(help.stdout, '"http://localhost:5052"'),
      help.stdout,
    );
  });

  it("stops every run, --help among them, when config-example.json leaves the beacon api out", () => {
    const help = runLookupCopy(
      { "config-example.json": '{ "request_timeout_ms": 30000 }' },
      ["--help"],
    );
    assert.equal(help.status, 1);
    assert.equal(help.stdout, "");
    assert.equal(
      help.stderr,
      "Error: fetch-execution-address/config-example.json → beacon_url is missing\n",
    );
  });
});

describe("bin/end-user/get-validator-payments.js", () => {
  let standIn;
  let folder;

  before(async () => {
    standIn = await startStandInPulseChain(paymentsChain());
    folder = fs.mkdtempSync(
      path.join(os.tmpdir(), "pulsechain-validator-analytics-test-cli-"),
    );
    fs.writeFileSync(
      path.join(folder, "config.json"),
      JSON.stringify(paymentsConfig(standIn)),
    );
  });

  after(async () => {
    await standIn.close();
    fs.rmSync(folder, { recursive: true, force: true });
  });

  it("answers --help on stdout, with exit code 0", async () => {
    const ended = await run(PAYMENTS, ["--help"]);
    assert.equal(ended.code, 0);
    assert.match(ended.stdout, /^Usage: get-validator-payments \[options\]/);
    assert.match(
      ended.stdout,
      /The start date is counted; the end date is not, so --start must come\nbefore --end\./,
    );
  });

  it("prints the totals as JSON, last, reading config.json from the folder it runs in", async () => {
    const ended = await run(
      PAYMENTS,
      [`--ids=${OURS.index}`, `--start=${START}`, `--end=${END}`],
      folder,
    );
    assert.equal(ended.code, 0, ended.stderr);
    assert.ok(
      ended.stdout.endsWith(
        `${JSON.stringify({ consensus: {}, execution: {} }, null, 2)}\n`,
      ),
    );
  });

  it("ends with exit code 1, saying why, when the run fails", async () => {
    const ended = await run(
      PAYMENTS,
      ["--ids=12345", `--start=${START}`, `--end=${END}`],
      folder,
    );
    assert.equal(ended.code, 1);
    assert.match(
      ended.stderr,
      /Error running validator payments calculation: Failed to fetch validator 12345: HTTP 404/,
    );
  });

  it("refuses --start 2026-02-30, naming --start, before it asks anything", async () => {
    const ended = await run(
      PAYMENTS,
      [`--ids=${OURS.index}`, "--start=2026-02-30", "--end=2026-03-05"],
      folder,
    );
    assert.equal(ended.code, 1);
    assert.match(
      ended.stderr,
      /option '--start <date>' argument '2026-02-30' is invalid/,
    );
  });

  it("refuses a date that is not a day in YYYY-MM-DD form", async () => {
    const ended = await run(PAYMENTS, [
      `--ids=${OURS.index}`,
      "--start=2026-1-1",
      `--end=${END}`,
    ]);
    assert.equal(ended.code, 1);
    assert.match(ended.stderr, /Not a day in YYYY-MM-DD form\./);
  });
});

describe("bin/end-user/get-validator-payments.js, with a config.json it refuses", () => {
  let standIn;
  let folder;

  before(async () => {
    // One withdrawal of 2 PLS to the tests' validator, so a total would show
    standIn = await startStandInPulseChain(
      paymentsChain({
        blocks: {
          25: {
            proposer: OTHER.index,
            withdrawals: [
              {
                validator_index: String(OURS.index),
                amount: "2000000000",
                address: WITHDRAWAL_ADDRESS,
              },
            ],
          },
        },
      }),
    );
    folder = fs.mkdtempSync(
      path.join(os.tmpdir(), "pulsechain-validator-analytics-test-settings-"),
    );
  });

  after(async () => {
    await standIn.close();
    fs.rmSync(folder, { recursive: true, force: true });
  });

  /**
   * Runs the calculator with config.json's settings, some changed.
   *
   * @param {Object} changed - The settings changed
   * @returns {Promise<{code: number, stdout: string, stderr: string}>} How it ended
   */
  async function runWith(changed) {
    fs.writeFileSync(
      path.join(folder, "config.json"),
      JSON.stringify({ ...paymentsConfig(standIn), ...changed }),
    );
    return run(
      PAYMENTS,
      [`--ids=${OURS.index}`, `--start=${START}`, `--end=${END}`],
      folder,
    );
  }

  it('stops with exit code 1, naming the setting, on a gwei_to_pls of "abc"', async () => {
    const ended = await runWith({ gwei_to_pls: "abc" });
    assert.equal(ended.code, 1);
    assert.match(
      ended.stderr,
      /config\.json → gwei_to_pls must be a power of ten from 1 to 10\^15: how many gwei make a PLS, 1000000000 on PulseChain; it is "abc"/,
    );
  });

  it("stops with exit code 1, naming the setting, on a gwei_to_pls that is no power of ten", async () => {
    const ended = await runWith({ gwei_to_pls: 123 });
    assert.equal(ended.code, 1);
    assert.match(
      ended.stderr,
      /config\.json → gwei_to_pls must be a power of ten/,
    );
  });

  it('stops with exit code 1, naming the setting, on a concurrency of "two"', async () => {
    const ended = await runWith({ concurrency: "two" });
    assert.equal(ended.code, 1);
    assert.match(
      ended.stderr,
      /config\.json → concurrency must be a whole number above 0; it is "two"/,
    );
  });

  it("names every problem at once, before it asks the chain anything", async () => {
    const ended = await runWith({
      beacon_url: "beacon",
      slot_interval_seconds: 0,
      retry_delay: 5,
    });
    assert.equal(ended.code, 1);
    assert.ok(
      ended.stderr.includes(
        [
          "config.json → retry_delay is not a setting this tool reads",
          'config.json → beacon_url must be an http or https url; it is "beacon"',
          "config.json → slot_interval_seconds must be a whole number above 0; it is 0\n",
        ].join("\n"),
      ),
      ended.stderr,
    );
    assert.doesNotMatch(ended.stderr, /HTTP|fetch/);
  });
});

describe("bin/end-user/get-validator-payments.js, its dates and a reader that stops", () => {
  let standIn;
  let folder;

  before(async () => {
    standIn = await startStandInPulseChain(paymentsChain());
    folder = fs.mkdtempSync(path.join(os.tmpdir(), "pva-payments-dates-"));
    fs.writeFileSync(
      path.join(folder, "config.json"),
      JSON.stringify(paymentsConfig(standIn)),
    );
  });

  after(async () => {
    if (standIn !== undefined) await standIn.close();
    if (folder !== undefined)
      fs.rmSync(folder, { recursive: true, force: true });
  });

  it("refuses a --start on or after --end, naming it, before it asks anything", async () => {
    for (const [start, end] of [
      ["2026-01-02", "2026-01-01"],
      ["2026-01-01", "2026-01-01"],
    ]) {
      standIn.asked.length = 0;
      const ended = await run(
        PAYMENTS,
        ["--ids", String(OURS.index), "--start", start, "--end", end],
        folder,
      );
      assert.equal(ended.code, 1);
      assert.deepEqual(standIn.asked, []);
      assert.ok(
        ended.stderr.includes(
          `option '--start <date>' argument '${start}' is invalid`,
        ),
        ended.stderr,
      );
    }
  });

  it("ends with exit code 1 when the program reading its output stops reading before the totals reach it", async () => {
    const code = await new Promise((resolve, reject) => {
      const child = spawn(
        process.execPath,
        [PAYMENTS, "--ids", String(OURS.index), "--start", START, "--end", END],
        { cwd: folder, stdio: ["ignore", "pipe", "ignore"] },
      );
      // The reader takes the first line and stops, as head -1 does
      child.stdout.once("data", () => child.stdout.destroy());
      child.on("error", reject);
      child.on("exit", (exitCode) => resolve(exitCode));
    });
    assert.equal(code, 1);
  });
});

describe("the start files in bin/end-user/", () => {
  for (const [startFile, toolFolder] of [
    ["fetch-execution-address.js", "fetch-execution-address"],
    ["get-validator-payments.js", "get-validator-payments"],
  ]) {
    it(`bin/end-user/${startFile} runs its tool with only the packages npm ci installs in ${toolFolder}/`, () => {
      const run = helpWithToolPackagesOnly(startFile, toolFolder);
      assert.equal(run.status, 0, run.stderr);
      assert.match(run.stdout, /^Usage: /);
    });
  }
});
