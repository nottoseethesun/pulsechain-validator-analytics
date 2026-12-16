/**
 * Runs a program as its owner runs it, in a child process, with the
 * owner's settings files handed to it empty: the two tools' command lines,
 * for the tests of those command lines, and the examples of
 * `docs/run-programmatically.md`, for the tests of that doc.
 * @module test/helpers/command-line-run
 *
 * The owner's settings files a run of a tool from the repo could read are
 * the address lookup's `config.json`, beside its files, and the
 * `config.json` the payments calculator reads in the folder it runs in:
 * `get-validator-payments/config.json`, or the top `config.json` when it
 * runs in the repo's top folder. Each is handed to the run empty, through
 * crypto-price-fetchers' preload of stand-in settings, unless a test hands
 * its own in their place through the environment it gives, as the test of
 * the examples hands the address lookup a `config.json` that names the
 * stand-in. A run in a temp folder of a test's own reads the
 * `config.json` the test writes there.
 */

import { execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import {
  STAND_IN_SETTINGS_PRELOAD,
  standInSettings,
} from "crypto-price-fetchers/lib/stand-in-settings";

/**
 * The repo's top folder.
 *
 * @returns {string} Its path
 */
export function repoTop() {
  return fileURLToPath(new URL("../..", import.meta.url));
}

/**
 * The environment that hands a run the owner's settings files empty,
 * through crypto-price-fetchers' preload of stand-in settings, which the
 * run is started with.
 *
 * @returns {Object<string, string>} The variables
 */
export function noOwnSettings() {
  return standInSettings({
    [path.join(repoTop(), "fetch-execution-address", "config.json")]: "{}",
    [path.join(repoTop(), "get-validator-payments", "config.json")]: "{}",
    [path.join(repoTop(), "config.json")]: "{}",
  });
}

/**
 * Runs a program, a command line or an example, which reads the owner's
 * settings files empty unless `env` hands it others.
 *
 * @param {string} script - The program
 * @param {string[]} args - Its arguments
 * @param {string} [cwd] - The folder it runs in
 * @param {Object<string, string>} [env={}] - More of the environment, laid over this process's and over the settings files handed empty, such as the time zone TZ names, or the stand-in settings `standInSettings` gives, which take the place of the empty ones
 * @returns {Promise<{code: number, stdout: string, stderr: string}>} How it ended
 */
export async function run(script, args, cwd, env = {}) {
  try {
    const { stdout, stderr } = await promisify(execFile)(
      process.execPath,
      ["--import", STAND_IN_SETTINGS_PRELOAD, script, ...args],
      {
        cwd,
        env: { ...process.env, ...noOwnSettings(), ...env },
        timeout: 30000,
      },
    );
    return { code: 0, stdout, stderr };
  } catch (error) {
    return { code: error.code, stdout: error.stdout, stderr: error.stderr };
  }
}
