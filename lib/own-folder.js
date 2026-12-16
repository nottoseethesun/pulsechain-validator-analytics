/**
 * The folder of the user's own files, in the user's home: each tool's
 * `config.json`, and the key store's `config.json` and `api-keys.json`.
 * @module lib/own-folder
 *
 * What: the tools run from a clone of the repo, or from the folder npm
 * installs the package in, which npm empties and fills again at each
 * update. So the files that are the user's are kept apart from either, in
 * the project's folder in the user's home, which every update leaves as
 * it is: `pulsechain-validator-analytics/` in the folder `XDG_CONFIG_HOME`
 * names, or in `~/.config` when it names none. Each tool's `config.json`
 * is in a folder of the tool's name there, as the tool's shipped
 * `config-example.json` is in its folder of the repo; the key store's two
 * files are at its top, as the repo's top `config-example.json` is at the
 * repo's top.
 *
 * How: crypto-price-fetchers' `settingsFolder`
 * (`crypto-price-fetchers/lib/home-folders`) works out the project's
 * folder, and each function here takes it from its caller, which imports
 * it from the packages of its own folder: this file, as all of `lib/`,
 * imports no package, so a tool of a clone runs with the packages `npm ci`
 * installs in the tool's folder. Each function reads the environment when
 * it is called, and none makes a folder.
 *
 * Fit: the address lookup's and the payments calculator's readers of
 * settings, and their helps, take their tool's file from
 * `ownSettingsFile`, and the key manager hands `ownFolder` to
 * crypto-price-fetchers' key store.
 */

import path from "node:path";

/** The project's name, which its folder in the home folder takes. */
const PROJECT = "pulsechain-validator-analytics";

/** The name of a user's settings file, in a tool's folder there. */
const SETTINGS_FILE = "config.json";

/**
 * The folder of the user's own files.
 *
 * @param {function(string, Object<string, string|undefined>): string} settingsFolder - crypto-price-fetchers' `settingsFolder`, which gives a project's folder in the home folder
 * @param {Object<string, string|undefined>} [environment=process.env] - The variables to read: the process's, unless a test gives others
 * @returns {string} `pulsechain-validator-analytics` in the folder `XDG_CONFIG_HOME` names, or in `~/.config`
 */
export function ownFolder(settingsFolder, environment = process.env) {
  return settingsFolder(PROJECT, environment);
}

/**
 * The user's settings file of a tool, which the tool lays over its
 * shipped defaults.
 *
 * @param {string} tool - The tool's folder in the repo: `fetch-execution-address` or `get-validator-payments`
 * @param {function(string, Object<string, string|undefined>): string} settingsFolder - crypto-price-fetchers' `settingsFolder`
 * @param {Object<string, string|undefined>} [environment=process.env] - The variables to read: the process's, unless a test gives others
 * @returns {string} `config.json` in the tool's folder in the folder of the user's own files
 */
export function ownSettingsFile(
  tool,
  settingsFolder,
  environment = process.env,
) {
  return path.join(ownFolder(settingsFolder, environment), tool, SETTINGS_FILE);
}
