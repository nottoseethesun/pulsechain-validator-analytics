/**
 * Tests that every command line this repo runs answers `--help`, and `-h`,
 * as the repo's CLAUDE.md asks: its options, then examples of its common
 * uses, then its exit codes.
 * @module test/command-line-help.test
 *
 * The checks are crypto-price-fetchers' (`crypto-price-fetchers/lib/command-line-help`),
 * the owner's repo of code his projects share, so every repo holds its help
 * to the same rule. Each command line runs in a child process, from the
 * repo's top folder, with no way to the owner's keys, and with the owner's
 * settings files handed to it empty (`NO_OWN_SETTINGS`); a help is printed
 * before anything is asked of the chain. `COMMAND_LINES` lists the two
 * tools, the key manager and its commands, the two Sindarin tools,
 * `bin/sindarin-sounds.js` and `bin/sindarin-reading.js`,
 * `bin/unlock-api-keys.sh`,
 * which bash runs, and the bins of
 * crypto-price-fetchers the npm targets run: its versions tool, which
 * `npm run github-project-deps` runs, and `run-actionlint`, which the lint
 * and `npm run audit:actionlint` run. A second test
 * holds the list to the repo, the tools' own packages included, so a
 * command line added later is held to the rule too.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  filesRunBy,
  filesUsingCommander,
  helpIntoClosedPipe,
  helpOf,
  helpProblems,
} from "crypto-price-fetchers/lib/command-line-help";
import {
  STAND_IN_SETTINGS_PRELOAD,
  standInSettings,
} from "crypto-price-fetchers/lib/stand-in-settings";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/**
 * What each command line's help runs with: crypto-price-fetchers' preload
 * of stand-in settings, which hands it empty the owner's settings files a
 * help run from the repo's top could read: the address lookup's
 * `config.json`, beside its files, and the top `config.json`, which the
 * payments calculator reads in the folder it runs in.
 */
const NO_OWN_SETTINGS = Object.freeze({
  NODE_OPTIONS: `--import=${STAND_IN_SETTINGS_PRELOAD}`,
  ...standInSettings({
    [path.join(REPO_TOP, "fetch-execution-address", "config.json")]: "{}",
    [path.join(REPO_TOP, "config.json")]: "{}",
  }),
});

/** crypto-price-fetchers' bins, by name, each with the file it runs, from its package.json. */
const DEPENDENCY_BINS = Object.freeze(
  Object.fromEntries(
    Object.entries(
      JSON.parse(
        fs.readFileSync(
          path.join(
            REPO_TOP,
            "node_modules/crypto-price-fetchers/package.json",
          ),
          "utf8",
        ),
      ).bin,
    ).map(([name, file]) => [
      name,
      `node_modules/crypto-price-fetchers/${file}`,
    ]),
  ),
);

/**
 * Every command line: the file it runs, the program that runs that file,
 * node unless `program` names a shell, and the subcommand, if any, whose
 * help is asked for.
 */
const COMMAND_LINES = Object.freeze(
  [
    { file: "bin/end-user/fetch-execution-address.js", command: [] },
    { file: "bin/end-user/get-validator-payments.js", command: [] },
    { file: "bin/end-user/manage-api-keys.js", command: [] },
    { file: "bin/end-user/manage-api-keys.js", command: ["set"] },
    { file: "bin/end-user/manage-api-keys.js", command: ["check-password"] },
    { file: "bin/sindarin-reading.js", command: [] },
    { file: "bin/sindarin-sounds.js", command: [] },
    { program: "bash", file: "bin/unlock-api-keys.sh", command: [] },
    { file: DEPENDENCY_BINS["github-project-deps"], command: [] },
    { file: DEPENDENCY_BINS["run-actionlint"], command: [] },
  ].map((commandLine) => ({ ...commandLine, env: NO_OWN_SETTINGS })),
);

/** Each module that declares a command, by the start file in bin/ that runs it. */
const COMMAND_MODULES = Object.freeze({
  "fetch-execution-address/fetch-execution-address.js":
    "bin/end-user/fetch-execution-address.js",
  "get-validator-payments/index.js": "bin/end-user/get-validator-payments.js",
});

describe("every command line's help", () => {
  for (const commandLine of COMMAND_LINES) {
    const name = [commandLine.file, ...commandLine.command].join(" ");
    it(`${name} answers --help with its options, examples of its uses and its exit codes, and -h with the same`, () => {
      const help = helpOf(REPO_TOP, commandLine, "--help");
      assert.deepEqual(helpProblems(help), []);
      assert.deepEqual(helpOf(REPO_TOP, commandLine, "-h"), help);
    });
  }
});

describe("every command line's help into a closed pipe", () => {
  for (const commandLine of COMMAND_LINES) {
    const name = [commandLine.file, ...commandLine.command].join(" ");
    it(`${name} ends quietly, with exit code 0, when the program reading its help has closed the pipe`, async () => {
      assert.deepEqual(await helpIntoClosedPipe(REPO_TOP, commandLine), {
        status: 0,
        stderr: "",
      });
    });
  }
});

describe("the list of command lines", () => {
  it("holds every file an npm target runs, every bin it runs, and every file that declares a command with commander", () => {
    const listed = new Set(COMMAND_LINES.map(({ file }) => file));
    for (const file of [
      ...filesRunBy(REPO_TOP, "."),
      ...filesRunBy(REPO_TOP, "fetch-execution-address"),
      ...filesRunBy(REPO_TOP, "get-validator-payments"),
    ]) {
      assert.ok(listed.has(path.posix.normalize(file)), `${file} is listed`);
    }
    const scripts = JSON.parse(
      fs.readFileSync(path.join(REPO_TOP, "package.json"), "utf8"),
    ).scripts;
    for (const script of Object.values(scripts)) {
      for (const command of script.split("&&")) {
        const name = command.trim().split(" ")[0];
        const bin = Object.hasOwn(DEPENDENCY_BINS, name)
          ? DEPENDENCY_BINS[name]
          : undefined;
        assert.ok(bin === undefined || listed.has(bin), `${name} is listed`);
      }
    }
    for (const file of filesUsingCommander(REPO_TOP)) {
      assert.ok(
        listed.has(file) || listed.has(COMMAND_MODULES[file]),
        `${file} declares a command; list its command line`,
      );
    }
  });
});
