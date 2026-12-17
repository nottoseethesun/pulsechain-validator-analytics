/**
 * Tests that every command line this repo runs answers `--help`, and `-h`,
 * as the repo's CLAUDE.md asks: its options, then examples of its common
 * uses, then its exit codes.
 * @module test/command-line-help.test
 *
 * The checks are crypto-price-fetchers' (`crypto-price-fetchers/lib/command-line-help`),
 * the owner's repo of code his projects share, so every repo holds its help
 * to the same rule. Each command line runs in a child process, from the
 * repo's top folder, with no way to the owner's keys, and with none of
 * the owner's settings files (`NO_OWN_SETTINGS`); a help is printed
 * before anything is asked of the chain. `COMMAND_LINES` lists the two
 * tools, the key manager and its commands, the builder of the repo's
 * site on GitHub Pages, `bin/build-pages-site.js`,
 * `bin/unlock-api-keys.sh`, which bash runs, and the bins of
 * crypto-price-fetchers the npm targets run: `run-actionlint` and
 * `run-zizmor`, which the lint, `npm run audit:actionlint` and
 * `npm run audit:zizmor` run. A second test
 * holds the list to the repo, the tools' own packages included, so a
 * command line added later is held to the rule too. A third checks that
 * the help of each command the package on npm gives, run from a clone,
 * names both its forms: the command an install from npm gives, and the
 * clone's (`BOTH_FORMS`).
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
import { noOwnSettings } from "./helpers/command-line-run.js";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/**
 * What each command line's help runs with: a folder of the user's own
 * files of the tests' own, whose settings files crypto-price-fetchers'
 * preload of stand-in settings hands it empty, with the files of a user's
 * a clone kept hidden (`noOwnSettings`), so a help reads none of the
 * owner's.
 */
const NO_OWN_SETTINGS = Object.freeze(noOwnSettings());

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
    { file: "bin/build-pages-site.js", command: [] },
    { file: "bin/migrate-to-config-under-home-dir.js", command: [] },
    { program: "bash", file: "bin/unlock-api-keys.sh", command: [] },
    { file: DEPENDENCY_BINS["run-actionlint"], command: [] },
    { file: DEPENDENCY_BINS["run-zizmor"], command: [] },
  ].map((commandLine) => ({ ...commandLine, env: NO_OWN_SETTINGS })),
);

/**
 * The words by which the help of each command the package on npm gives,
 * run from a clone, names its two forms, by the command's start file: the
 * command an install from npm gives, then the clone's. The two tools'
 * examples run the installed command, and name the clone's; the key
 * manager's run the clone's, and name the installed one
 * (crypto-price-fetchers' `installedHelp`).
 */
const BOTH_FORMS = Object.freeze({
  "bin/end-user/fetch-execution-address.js": [
    "$ fetch-execution-address ",
    "run node bin/end-user/fetch-execution-address.js",
  ],
  "bin/end-user/get-validator-payments.js": [
    "$ get-validator-payments ",
    "run node bin/end-user/get-validator-payments.js",
  ],
  "bin/end-user/manage-api-keys.js": [
    "Installed from npm, the command is pulsechain-validator-analytics-api-keys,",
    "$ npm run api-keys",
  ],
});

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

describe("the help of each command the package on npm gives", () => {
  it("names, run from a clone, both forms of the command: the one an install from npm gives, and the clone's", () => {
    const { bin } = JSON.parse(
      fs.readFileSync(path.join(REPO_TOP, "package.json"), "utf8"),
    );
    for (const file of Object.values(bin)) {
      assert.ok(Object.hasOwn(BOTH_FORMS, file), `${file} is in BOTH_FORMS`);
      const help = helpOf(
        REPO_TOP,
        { file, command: [], env: NO_OWN_SETTINGS },
        "--help",
      );
      assert.equal(help.status, 0, help.stderr);
      const words = help.stdout.replace(/\s+/g, " ");
      for (const form of BOTH_FORMS[file]) {
        assert.ok(words.includes(form), `${file}: ${form}`);
      }
    }
  });
});
