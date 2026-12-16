/**
 * The address each PulseChain validator's withdrawal credentials name, read
 * from a beacon node's api: its execution address.
 * @module fetch-execution-address/execution-address
 *
 * A validator's withdrawal credentials name an execution layer address when
 * they are of the 0x01 kind, or of the 0x02 kind, which EIP-7251 adds for a
 * validator whose balance compounds: the address is their last 20 bytes,
 * written in
 * EIP-55's mixed case, as LP Ranger writes addresses (crypto-price-fetchers'
 * `eip55`). Each
 * validator is looked up directly, by public key or index, at the finalized
 * state, so nothing is scanned. A validator that cannot be looked up gets
 * the error in place of its address, and the others are still looked up;
 * a lookup the beacon node gives no answer to within the time limit the
 * caller gives, its body included, counts as one that cannot be
 * (crypto-price-fetchers' `fetchWithinTimeLimit`).
 *
 * The beacon node's api asked unless the command line names another is
 * `beacon_url` in the settings, and the time limit on a lookup is
 * `request_timeout_ms` there: the shipped defaults,
 * `config-example.json` beside this file, which git keeps and which holds
 * every setting, with the user's `config.json` laid over them, in the
 * tool's folder in the folder of the user's own files, in the home folder
 * (`ownSettingsFile`, `../lib/own-folder.js`), which an update of the
 * installed package keeps. crypto-price-fetchers' shared reader of settings files
 * (`crypto-price-fetchers/lib/settings-file`), which every tool of the
 * owner's projects reads its settings with, reads each file and holds
 * it to `SETTINGS_SCHEMA`, built from crypto-price-fetchers' kinds of
 * value (`crypto-price-fetchers/lib/settings-schema`), as LP Ranger checks
 * its settings: a file that is not JSON, a key the schema does not name,
 * a value of the wrong kind, or a setting the shipped defaults leave out
 * is refused, with every problem listed. No setting's default is written
 * in this code.
 */

import { fileURLToPath } from "node:url";
import { eip55 } from "crypto-price-fetchers/lib/repo-checks";
import {
  laySettings,
  readOwnSettings,
  readShippedSettings as readShippedFile,
} from "crypto-price-fetchers/lib/settings-file";
import { KINDS } from "crypto-price-fetchers/lib/settings-schema";
import { fetchWithinTimeLimit } from "crypto-price-fetchers/lib/time-limited-fetch";
import { settingsFolder } from "crypto-price-fetchers/lib/home-folders";
import { ownSettingsFile } from "../lib/own-folder.js";

/** The shipped defaults, beside this file, which git keeps: every setting, with its default. */
const SHIPPED_FILE = fileURLToPath(
  new URL("./config-example.json", import.meta.url),
);

/**
 * The JSON Schema of config.json: the beacon node's api, how long a
 * lookup may go without an answer, and no other key.
 */
export const SETTINGS_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  properties: {
    beacon_url: KINDS.url,
    request_timeout_ms: KINDS.timeLimitMs,
  },
});

/**
 * Reads the shipped defaults, checked against the schema, with every
 * setting required.
 *
 * @param {string} [file] - The shipped defaults: `config-example.json` beside this file, unless a test names another
 * @returns {{beacon_url: string, request_timeout_ms: number}} The settings
 * @throws {Error} When the file is missing, cannot be read, is not JSON, or has a problem the schema finds, a setting left out among them, every problem listed
 */
export function readShippedSettings(file = SHIPPED_FILE) {
  return readShippedFile({
    shippedFile: file,
    schema: SETTINGS_SCHEMA,
    shippedName: "fetch-execution-address/config-example.json",
  });
}

/**
 * Lays the settings of the user's config.json over the shipped defaults,
 * once that file holds to the schema; a missing one gives none.
 *
 * @param {{beacon_url: string, request_timeout_ms: number}} shipped - The shipped defaults (`readShippedSettings`)
 * @param {string} [file] - The user's `config.json`, in the tool's folder in the folder of the user's own files (`ownSettingsFile`), unless a caller names another; each problem names it as it is given
 * @returns {{beacon_url: string, request_timeout_ms: number}} The settings
 * @throws {Error} When the file cannot be read, is not JSON, or has a problem the schema finds, every problem listed
 */
export function readSettings(
  shipped,
  file = ownSettingsFile("fetch-execution-address", settingsFolder),
) {
  const own = readOwnSettings({
    ownFile: file,
    schema: SETTINGS_SCHEMA,
    ownName: file,
  });
  return laySettings(shipped, own);
}

/** What a validator whose withdrawal credentials name no address gets. */
export const NOT_SET =
  "Not set (withdrawal credentials not configured for execution address)";

/**
 * Reads the address withdrawal credentials name.
 *
 * @param {string} withdrawalCredentials - The credentials, as hex
 * @returns {?string} The address, in EIP-55's mixed case, when they are of the 0x01 or 0x02 kind, else null
 */
export function executionAddressOf(withdrawalCredentials) {
  return /^0x0[12]/.test(withdrawalCredentials)
    ? eip55("0x" + withdrawalCredentials.slice(-40))
    : null;
}

/**
 * Looks up each validator's execution address.
 *
 * @param {string[]} ids - The validators, by public key or index
 * @param {string} beaconUrl - The beacon node's api
 * @param {{timeoutMs: number}} options - How long a lookup may go without an answer, in milliseconds: the settings' request_timeout_ms
 * @returns {Promise<Object<string, string>>} Each validator's address, `NOT_SET`, or the error that stopped its lookup
 */
export async function fetchValidatorExecutionAddress(
  ids,
  beaconUrl,
  { timeoutMs },
) {
  const results = {};
  for (const id of ids) {
    try {
      // The time limit covers the answer's body too
      const res = await fetchWithinTimeLimit(
        `${beaconUrl}/eth/v1/beacon/states/finalized/validators/${id}`,
        {},
        { timeoutMs, name: "the beacon node" },
      );
      if (!res.ok) {
        throw new Error(
          `HTTP error! Status: ${res.status} for validator ID: ${id}`,
        );
      }
      const data = await res.json();
      const withdrawalCred = data.data.validator.withdrawal_credentials;
      results[id] = executionAddressOf(withdrawalCred) ?? NOT_SET;
    } catch (error) {
      const message = error.message;
      console.error(
        `Error fetching execution address for validator ${id}:`,
        message,
      );
      results[id] = "Error: " + message;
    }
  }
  return results;
}
