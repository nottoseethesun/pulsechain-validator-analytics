/**
 * Runs a program as its owner runs it, in a child process, with none of
 * the owner's settings files: the two tools' command lines, for the tests
 * of those command lines, and the examples of
 * `docs/run-programmatically.md`, for the tests of that doc.
 * @module test/helpers/command-line-run
 *
 * A run of a tool reads the user's `config.json` of the tool in the folder
 * of the user's own files, in the home folder (`lib/own-folder.js`), in
 * the folder `XDG_CONFIG_HOME` names when it names one. So each run is
 * handed, in `XDG_CONFIG_HOME`, a folder of the tests' own, which no test
 * writes, and each tool's `config.json` there, and the key store's, is
 * handed to it empty, through crypto-price-fetchers' preload of stand-in
 * settings, so no file of the owner's is read. A test hands a run
 * settings of its own through the environment it gives: `ownSettingsIn`
 * writes them into a temp folder of the test's own, laid out as the folder
 * of the user's own files, and gives the `XDG_CONFIG_HOME` that names it.
 * A command stops while a file of a user's is left in the clone's folders
 * (`tools/migration/clone-files.js`), so each run is also handed
 * crypto-price-fetchers' preload that hides those files
 * (`crypto-price-fetchers/util/migration/clone-files-hidden`), which a
 * clone of the owner's may hold.
 */

import { execFile } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";
import { settingsFolder } from "crypto-price-fetchers/lib/home-folders";
import {
  STAND_IN_SETTINGS_PRELOAD,
  standInSettings,
} from "crypto-price-fetchers/lib/stand-in-settings";
import {
  CLONE_FILES_HIDDEN_PRELOAD,
  cloneFilesHidden as cloneFilesNamed,
} from "crypto-price-fetchers/util/migration/clone-files-hidden";
import { ownFolder, ownSettingsFile } from "../../lib/own-folder.js";
import { CLONE_FILES } from "../../tools/migration/clone-files.js";

/** The tools, each by its folder in the repo, which names its folder of the user's own files. */
const TOOLS = Object.freeze([
  "fetch-execution-address",
  "get-validator-payments",
]);

/**
 * The repo's top folder.
 *
 * @returns {string} Its path
 */
export function repoTop() {
  return fileURLToPath(new URL("../..", import.meta.url));
}

/**
 * A tool's config.json in a folder that `XDG_CONFIG_HOME` names, where the
 * tool reads it.
 *
 * @param {string} configHome - The folder `XDG_CONFIG_HOME` names
 * @param {string} tool - The tool's folder in the repo: `fetch-execution-address` or `get-validator-payments`
 * @returns {string} The file's path
 */
export function userSettingsFile(configHome, tool) {
  return ownSettingsFile(tool, settingsFolder, {
    XDG_CONFIG_HOME: configHome,
  });
}

/**
 * Writes settings files of a test's own into a folder of the test's,
 * laid out as the folder of the user's own files, and gives the
 * environment that has a run read them there.
 *
 * @param {string} configHome - The test's folder, for `XDG_CONFIG_HOME` to name
 * @param {Object<string, string>} files - The text of each tool's config.json, by the tool's folder in the repo
 * @returns {{XDG_CONFIG_HOME: string}} The variable, to lay into the run's environment
 */
export function ownSettingsIn(configHome, files) {
  for (const [tool, text] of Object.entries(files)) {
    const file = userSettingsFile(configHome, tool);
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  }
  return { XDG_CONFIG_HOME: configHome };
}

/**
 * The environment that hides from a run the files of a user's that a
 * clone kept in its own folders: crypto-price-fetchers' preload, which a
 * run of node loads from `NODE_OPTIONS`, and the variable that names the
 * files, each by its full path in this clone.
 *
 * @returns {{NODE_OPTIONS: string, CLONE_FILES_HIDDEN: string}} The variables
 */
export function cloneFilesHidden() {
  return {
    NODE_OPTIONS: `--import=${CLONE_FILES_HIDDEN_PRELOAD}`,
    ...cloneFilesNamed(repoTop(), CLONE_FILES),
  };
}

/**
 * The environment that hands a run none of the owner's settings files: a
 * folder of the tests' own in `XDG_CONFIG_HOME`, which no test writes,
 * with each tool's config.json there, and the key store's, handed to the
 * run empty, through crypto-price-fetchers' preload of stand-in settings,
 * and the files of a user's a clone kept hidden (`cloneFilesHidden`):
 * `NODE_OPTIONS` loads both preloads, the stand-ins' last.
 *
 * @returns {Object<string, string>} The variables
 */
export function noOwnSettings() {
  const configHome = path.join(
    os.tmpdir(),
    "pulsechain-validator-analytics-test-no-config-home",
  );
  const keyStoreSettings = path.join(
    ownFolder(settingsFolder, { XDG_CONFIG_HOME: configHome }),
    "config.json",
  );
  const hidden = cloneFilesHidden();
  return {
    XDG_CONFIG_HOME: configHome,
    ...hidden,
    NODE_OPTIONS: `${hidden.NODE_OPTIONS} --import=${STAND_IN_SETTINGS_PRELOAD}`,
    ...standInSettings({
      ...Object.fromEntries(
        TOOLS.map((tool) => [userSettingsFile(configHome, tool), "{}"]),
      ),
      [keyStoreSettings]: "{}",
    }),
  };
}

/**
 * Runs a program, a command line or an example, which reads none of the
 * owner's settings files, and reads the settings `env` hands it.
 *
 * @param {string} script - The program
 * @param {string[]} args - Its arguments
 * @param {string} [cwd] - The folder it runs in
 * @param {Object<string, string>} [env={}] - More of the environment, laid over this process's and over `noOwnSettings`, such as the time zone TZ names, or the `XDG_CONFIG_HOME` that `ownSettingsIn` gives
 * @returns {Promise<{code: number, stdout: string, stderr: string}>} How it ended
 */
export async function run(script, args, cwd, env = {}) {
  try {
    const { stdout, stderr } = await promisify(execFile)(
      process.execPath,
      [script, ...args],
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
