/**
 * @fileoverview Node.js script to fetch the execution (withdrawal) address for PulseChain validators.
 *
 * This script uses a beacon node's api, the one its settings name unless another is named, to directly look up
 * validator details by public key or index and extracts the execution address from the withdrawal
 * credentials (if set with the 0x01 or 0x02 prefix). The lookup is in `./execution-address.js`.
 *
 * Installation:
 * 1. Node.js 24 or later.
 * 2. `npm install --global pulsechain-validator-analytics`, which gives the command; or, in a clone of
 *    the repo, `npm ci`, which installs the dependencies (commander, for the command line, and
 *    crypto-price-fetchers).
 *
 * Usage:
 * - Run as the command the package gives, from any folder, or via the repo's start file:
 *   fetch-execution-address --ids=12345,<public-key>,67890
 * - --ids: Comma-separated list of validator IDs (public keys like '0xabc...' or indices like '12345') (required).
 * - --beacon-url: The beacon node's api, in place of the one the settings name: `beacon_url` in the
 *   shipped defaults, `config-example.json` in this folder, with the user's `config.json`, in this
 *   tool's folder in the folder of the user's own files, laid over them (`./execution-address.js`).
 * - --help: Lists the options and the exit codes.
 *
 * The script will output the execution address for each validator or indicate if it's not set.
 *
 * Note: it asks the beacon node for each validator by its index or public
 * key, so it scans no slots.
 */

import { fileURLToPath } from "node:url";
import { Command, InvalidArgumentError } from "commander";
import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import { isHttpUrl } from "crypto-price-fetchers/lib/http-url";
import { settingsFolder } from "crypto-price-fetchers/lib/home-folders";
import { leftInCloneProblem } from "../tools/migration/files-left-in-clone.js";
import { ownFolder, ownSettingsFile } from "../lib/own-folder.js";
import {
  VALIDATOR_IDS_DESCRIPTION,
  validatorIdsParser,
} from "../lib/validator-ids.js";
import {
  fetchValidatorExecutionAddress,
  readSettings,
  readShippedSettings,
} from "./execution-address.js";

/** The clone's top folder, or the installed package's, one above this one. */
const PROJECT_TOP = fileURLToPath(new URL("..", import.meta.url));

/** The file of a user's that a clone kept for the lookup, by its path from the clone's top folder. */
const LEFT_IN_CLONE = Object.freeze(["fetch-execution-address/config.json"]);

/**
 * What the help says after the options.
 *
 * @param {string} ownFile - The user's config.json (`ownSettingsFile`)
 * @returns {string} The text
 */
function helpAfter(ownFile) {
  return `
The beacon node's api defaults to beacon_url in the settings: the shipped
defaults, config-example.json in the tool's folder, with your config.json
laid over them, read from
  ${ownFile}
That file is in ~/.config, or in the folder XDG_CONFIG_HOME names, so an
update of the package leaves it as it is. A lookup that gets no answer
within request_timeout_ms gives its error in place of the address. When
your config.json is refused, the help shows the shipped default, and any
other run stops on its problems. When config-example.json is refused,
every run stops on its problems, --help among them. In a clone of the
repo, run node bin/end-user/fetch-execution-address.js from its top
folder in place of fetch-execution-address.

Examples:
  The execution address of one validator, by its index:
    $ fetch-execution-address --ids 12345
  The addresses of two validators, one by index and one by public key,
  from a beacon node on this computer:
    $ fetch-execution-address --ids 12345,<public-key> --beacon-url http://localhost:5052

Exit codes:
  0  each validator's address was printed, or the error that stopped its
     lookup in its place
  1  a mistake in the arguments or in a settings file, or a run that
     failed`;
}

/**
 * Checks the beacon node's url, as commander parses it.
 *
 * @param {string} value - The url typed
 * @returns {string} The url
 * @throws {InvalidArgumentError} When it is not an http or https url
 */
function beaconUrl(value) {
  if (!isHttpUrl(value))
    throw new InvalidArgumentError("Not an http or https url.");
  return value;
}

/**
 * Builds the command line.
 *
 * @param {string} defaultBeaconUrl - The beacon node's api taken when --beacon-url is not given
 * @returns {import('commander').Command} The command, without its action
 */
function buildCommand(defaultBeaconUrl) {
  return new Command("fetch-execution-address")
    .description(
      "Finds the execution address of each PulseChain validator named: the address its withdrawal credentials name.",
    )
    .requiredOption(
      "--ids <ids>",
      VALIDATOR_IDS_DESCRIPTION,
      validatorIdsParser(InvalidArgumentError),
    )
    .option(
      "--beacon-url <url>",
      "the beacon node's api",
      beaconUrl,
      defaultBeaconUrl,
    )
    .addHelpText(
      "after",
      helpAfter(ownSettingsFile("fetch-execution-address", settingsFolder)),
    );
}

/**
 * The command line and its settings: --beacon-url defaults to the beacon
 * node's api the settings name, and a lookup takes the settings' time
 * limit. When config.json cannot be taken, or a config.json is left in
 * the clone's folders (`../tools/migration/files-left-in-clone.js`),
 * the shipped defaults stand in, and a hook before the action stops the
 * run, with exit code 1 and every problem listed: --help still prints
 * the help, and a mistake in an option is still named first.
 *
 * @param {{beacon_url: string, request_timeout_ms: number}} shipped - The shipped defaults (`readShippedSettings`)
 * @returns {{command: import('commander').Command, settings: {beacon_url: string, request_timeout_ms: number}}} The command, without its action, and the settings
 */
function lookupCommand(shipped) {
  try {
    const left = leftInCloneProblem(
      PROJECT_TOP,
      LEFT_IN_CLONE,
      ownFolder(settingsFolder),
    );
    if (left !== null) throw new Error(left);
    const settings = readSettings(shipped);
    return { command: buildCommand(settings.beacon_url), settings };
  } catch (error) {
    const command = buildCommand(shipped.beacon_url).hook(
      "preAction",
      (refused) => refused.error(`Error: ${error.message}`),
    );
    return { command, settings: shipped };
  }
}

/**
 * Reads the shipped defaults, config-example.json, beside this file. When
 * they are refused, it says why on stderr and sets exit code 1, and the
 * lookup runs nothing, --help among the runs it refuses.
 *
 * @returns {?{beacon_url: string, request_timeout_ms: number}} The shipped defaults, or null when they are refused
 */
function shippedSettings() {
  try {
    return readShippedSettings();
  } catch (error) {
    console.error(`Error: ${error.message}`);
    process.exitCode = 1;
    return null;
  }
}

endQuietlyWhenOutputCloses();
const shipped = shippedSettings();
if (shipped !== null) {
  const { command, settings } = lookupCommand(shipped);
  await command
    .action(async ({ ids, beaconUrl }) => {
      try {
        const results = await fetchValidatorExecutionAddress(ids, beaconUrl, {
          timeoutMs: settings.request_timeout_ms,
        });
        console.log("Validator Execution Addresses:");
        for (const [id, address] of Object.entries(results)) {
          console.log(`- ID ${id}: ${address}`);
        }
      } catch (error) {
        console.error("Fatal error:", error.message);
        process.exitCode = 1;
      }
    })
    .parseAsync(process.argv);
}
