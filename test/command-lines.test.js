/**
 * Tests of the two tools' command lines, run as their owner runs them, in
 * a child process, against a stand-in beacon node and rpc endpoint served
 * on this computer (`helpers/stand-in-pulsechain.js`).
 * @module test/command-lines.test
 *
 * Each tool reads the user's config.json in the folder of the user's own
 * files, which `XDG_CONFIG_HOME` names, so a run that takes settings of
 * the test's own is handed a temp folder of the test's own there, removed
 * afterwards, which holds a config.json that names the stand-in
 * (`ownSettingsIn`).
 */

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import http from "node:http";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  DAY_COUNTED,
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
  noOwnSettings,
  ownSettingsIn,
  run,
  userSettingsFile,
} from "./helpers/command-line-run.js";
import { STAND_IN_SETTINGS_PRELOAD } from "crypto-price-fetchers/lib/stand-in-settings";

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
 * The environment that hands a run the owner's settings files empty
 * (`helpers/command-line-run.js`), for the runs that start a tool their
 * own way.
 */
const NO_OWN_SETTINGS = Object.freeze(noOwnSettings());

/**
 * Runs a tool's start file with `--help` as a checkout runs it after
 * `npm ci` in the tool's folder alone: from a copy of the start file in the
 * `bin/end-user/` of a temp folder, beside links to the tool's folder, to
 * `lib/`, the code both tools share, and to `tools/`, whose migration's
 * code they import, with no packages of the top folder's to resolve from. `--preserve-symlinks` keeps the links' paths, so the
 * tool's modules look for packages in the tool's folder, through the link,
 * and in no folder of the repo. The tool reads none of the owner's
 * settings files (`NO_OWN_SETTINGS`).
 *
 * @param {string} startFile - The start file's name in `bin/end-user/`
 * @param {string} toolFolder - The tool's folder, from the repo's top
 * @returns {import('node:child_process').SpawnSyncReturns<string>} The run
 */
function helpWithToolPackagesOnly(startFile, toolFolder) {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), "pva-start-file-"));
  const links = [
    path.join(top, toolFolder),
    path.join(top, "lib"),
    path.join(top, "tools"),
  ];
  try {
    fs.writeFileSync(path.join(top, "package.json"), '{"type":"module"}\n');
    fs.mkdirSync(path.join(top, "bin", "end-user"), { recursive: true });
    fs.copyFileSync(
      path.join(REPO_TOP, "bin", "end-user", startFile),
      path.join(top, "bin", "end-user", startFile),
    );
    fs.symlinkSync(path.join(REPO_TOP, toolFolder), links[0], "dir");
    fs.symlinkSync(path.join(REPO_TOP, "lib"), links[1], "dir");
    fs.symlinkSync(path.join(REPO_TOP, "tools"), links[2], "dir");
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
 * own. The lookup reads its shipped defaults beside its own files, files
 * of the repo, so the copy is its code, package.json and committed
 * config-example.json, in a temp folder, beside links to `lib/` and
 * `tools/`, with a link to its `node_modules`, and a
 * `config-example.json` given written into it. A `config.json` given is
 * written into a folder of the user's own files of the run's own, in the
 * temp folder, which `XDG_CONFIG_HOME` names, so no file of the owner's
 * is read.
 *
 * @param {{"config.json": (string|undefined), "config-example.json": (string|undefined)}} files - The text of each settings file to write, by name
 * @param {string[]} args - The arguments
 * @returns {import('node:child_process').SpawnSyncReturns<string> & {ownFile: string}} The run, and the path of the config.json it reads, which its messages name
 */
function runLookupCopy(files, args) {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), "pva-lookup-"));
  const copy = path.join(top, "fetch-execution-address");
  const configHome = path.join(top, "config-home");
  const links = [
    path.join(copy, "node_modules"),
    path.join(top, "lib"),
    path.join(top, "tools"),
  ];
  try {
    fs.mkdirSync(copy);
    for (const file of fs.readdirSync(LOOKUP_FOLDER)) {
      if (/\.js$|^package\.json$|^config-example\.json$/.test(file))
        fs.copyFileSync(path.join(LOOKUP_FOLDER, file), path.join(copy, file));
    }
    if (files["config-example.json"] !== undefined)
      fs.writeFileSync(
        path.join(copy, "config-example.json"),
        files["config-example.json"],
      );
    const env = ownSettingsIn(
      configHome,
      files["config.json"] === undefined
        ? {}
        : { "fetch-execution-address": files["config.json"] },
    );
    fs.symlinkSync(path.join(LOOKUP_FOLDER, "node_modules"), links[0], "dir");
    fs.symlinkSync(path.join(REPO_TOP, "lib"), links[1], "dir");
    fs.symlinkSync(path.join(REPO_TOP, "tools"), links[2], "dir");
    const ended = spawnSync(
      process.execPath,
      [path.join(copy, "fetch-execution-address.js"), ...args],
      {
        cwd: top,
        env: { ...process.env, ...env },
        encoding: "utf8",
        timeout: 30000,
      },
    );
    return {
      ...ended,
      ownFile: userSettingsFile(configHome, "fetch-execution-address"),
    };
  } finally {
    for (const link of links) if (fs.existsSync(link)) fs.unlinkSync(link);
    fs.rmSync(top, { recursive: true, force: true });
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
      `Error: ${stopped.ownFile} → beacon_url must be an http or https url; it is "localhost:5052"\n`,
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
  let settings;

  before(async () => {
    standIn = await startStandInPulseChain(paymentsChain());
    folder = fs.mkdtempSync(
      path.join(os.tmpdir(), "pulsechain-validator-analytics-test-cli-"),
    );
    settings = ownSettingsIn(folder, {
      "get-validator-payments": JSON.stringify(paymentsConfig(standIn)),
    });
  });

  after(async () => {
    await standIn.close();
    fs.rmSync(folder, { recursive: true, force: true });
  });

  it("answers --help on stdout, with exit code 0, naming this computer's time zone as the one --start and --end are read in when --tz and timezone name none", async () => {
    const ended = await run(PAYMENTS, ["--help"], undefined, {
      TZ: "Asia/Tokyo",
    });
    assert.equal(ended.code, 0);
    assert.match(ended.stdout, /^Usage: get-validator-payments \[options\]/);
    assert.match(
      ended.stdout,
      /The period counted runs from --start to --end, both counted, to the\nsecond/,
    );
    assert.ok(
      ended.stdout
        .replace(/\s+/g, " ")
        .includes(
          "when not given, timezone in the settings, or, when that is null, this computer's, now Asia/Tokyo",
        ),
      ended.stdout,
    );
  });

  it("prints the totals as JSON, last, with whether the period is over and the blocks counted, reading the user's config.json in the folder of the user's own files, whichever folder it runs in", async () => {
    const ended = await run(
      PAYMENTS,
      [`--ids=${OURS.index}`, `--start=${START}`, `--end=${END}`, "--tz=UTC"],
      os.tmpdir(),
      settings,
    );
    assert.equal(ended.code, 0, ended.stderr);
    assert.ok(
      ended.stdout.endsWith(
        `${JSON.stringify(
          {
            periodOver: true,
            blocksCounted: DAY_COUNTED,
            consensus: {},
            execution: {},
          },
          null,
          2,
        )}\n`,
      ),
    );
  });

  it("ends with exit code 1, saying why, when the run fails", async () => {
    const ended = await run(
      PAYMENTS,
      ["--ids=12345", `--start=${START}`, `--end=${END}`, "--tz=UTC"],
      undefined,
      settings,
    );
    assert.equal(ended.code, 1);
    assert.match(
      ended.stderr,
      /Error running validator payments calculation: Failed to fetch validator 12345: HTTP 404/,
    );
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
   * Runs the calculator with the settings of the user's config.json, some
   * changed.
   *
   * @param {Object} changed - The settings changed
   * @returns {Promise<{code: number, stdout: string, stderr: string}>} How it ended
   */
  async function runWith(changed) {
    return run(
      PAYMENTS,
      [`--ids=${OURS.index}`, `--start=${START}`, `--end=${END}`, "--tz=UTC"],
      undefined,
      ownSettingsIn(folder, {
        "get-validator-payments": JSON.stringify({
          ...paymentsConfig(standIn),
          ...changed,
        }),
      }),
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

  it("names every problem at once, each with the file's full path, before it asks the chain anything", async () => {
    const ended = await runWith({
      beacon_url: "beacon",
      slot_interval_seconds: 0,
      retry_delay: 5,
    });
    const file = userSettingsFile(folder, "get-validator-payments");
    assert.equal(ended.code, 1);
    assert.ok(
      ended.stderr.includes(
        [
          `${file} → retry_delay is not a setting this tool reads`,
          `${file} → beacon_url must be an http or https url; it is "beacon"`,
          `${file} → slot_interval_seconds must be a whole number above 0; it is 0\n`,
        ].join("\n"),
      ),
      ended.stderr,
    );
    assert.doesNotMatch(ended.stderr, /HTTP|fetch/);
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
