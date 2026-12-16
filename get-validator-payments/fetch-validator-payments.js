/**
 * @fileoverview Script to calculate validator payments, in $pls "Pulse" token,
 * on PulseChain for consensus and execution layers.
 *
 * This script scans the PulseChain beacon chain slots whose blocks were finalized in a given period of
 * time, to compute totals for consensus layer payments (via withdrawals, less the stake a full exit
 * returns) and execution layer payments (via the tips of proposed blocks). It asks the beacon node's api and the rpc endpoint its settings
 * name: the shipped defaults in config-example.json, with config.json laid over them.
 *
 * A validator's stake, 32,000,000 PLS on PulseChain, is a deposit, not a payment. Every withdrawal
 * before the validator's withdrawable epoch is a partial withdrawal, of what its balance holds above
 * the stake, and counts in full. Its full exit is the withdrawal at or after that epoch, which the
 * beacon node gives with the validator: it returns the whole balance, so only what it pays above the
 * stake counts, and none of it when penalties left less than the stake.
 *
 * A full per-wallet address breakdown is provided so that coins are tracked on a per-wallet basis,
 * including by fee payment type (Consensus Layer and Execution Layer). Each address is written in
 * EIP-55's mixed case, as LP Ranger writes addresses, whatever case the beacon node gives it in, so
 * one address has one key (crypto-price-fetchers' `eip55`).
 *
 * Public API: The main function is getValidatorPayments(ids, firstSecond, lastSecond, config), where ids can
 * be validator public keys or indices, the period counted runs from its first second to its last, each in
 * seconds since 1970-01-01 00:00:00 UTC, and config is the settings that readConfig() reads.
 *
 * Configuration:
 * - readConfig() loads major configuration values (e.g., API endpoints, concurrency): the shipped
 *   defaults, `config-example.json` beside this file, which holds every setting, with the user's
 *   `config.json` laid over them, in the tool's folder in the folder of the user's own files, in the
 *   home folder (`ownSettingsFile`, `../lib/own-folder.js`), which an update of the installed
 *   package keeps, each setting there taking the place of the same one;
 *   getValidatorPayments reads them when no config is passed. Before the calculator takes a setting,
 *   readConfig checks each file against SETTINGS_SCHEMA, its JSON Schema, a description in JSON of the
 *   keys the file may hold and the kind of value each takes, with crypto-price-fetchers' shared reader
 *   of settings files, which every tool of the owner's projects reads its settings with, as LP Ranger
 *   checks its settings: a file that is not JSON, a key the schema does
 *   not name, a value of the wrong kind, or a setting the shipped defaults leave out stops the run, with
 *   every problem listed. No setting's default is written in this code, and without a config.json the
 *   calculator runs on the shipped defaults.
 *
 * - The shipped defaults, config-example.json:
 *   {
 *     "beacon_url": "https://rpc-beacon.pulsechain.com",
 *     "rpc_url": "https://rpc.pulsechain.com",
 *     "slot_interval_seconds": 10,
 *     "gwei_to_pls": 1000000000,
 *     "max_effective_balance": 32000000,
 *     "slots_per_epoch": 32,
 *     "concurrency": 90,
 *     "retry_delay_ms": 1000,
 *     "request_timeout_ms": 30000,
 *     "timezone": null
 *   }
 * - Set, in config.json, the values that differ.
 * - "slot_interval_seconds" is the length of the chain's slots, which turns a moment into a slot:
 *   10 on PulseChain, as its beacon node's /eth/v1/config/spec says (SECONDS_PER_SLOT).
 * - "gwei_to_pls" is how many gwei, the unit the beacon node gives amounts in, make a PLS: a power of
 *   ten, 1,000,000,000 on PulseChain, so a total in gwei is written as exact decimal PLS.
 * - "max_effective_balance" is the stake, in PLS: 32,000,000 on PulseChain, as the spec's
 *   MAX_EFFECTIVE_BALANCE, 32,000,000,000,000,000 gwei, says. "slots_per_epoch" turns an epoch into
 *   its first slot: the validator's withdrawable epoch, and the last epoch finalized in a state of the
 *   chain, which sets the blocks a period counts: 32 on PulseChain (SLOTS_PER_EPOCH).
 * - "retry_delay_ms" sets the wait before a failed request is tried again, times its attempt: at most
 *   536870911, so the longest wait, after the 4th attempt, is one Node's timers keep. No wait follows
 *   the last attempt.
 * - "request_timeout_ms" sets how long a request may take, its whole answer read, before it counts as
 *   failed: at most 2147483647, the longest Node's timers keep.
 * - "timezone" is the time zone the command line reads --start and --end in when --tz is not given:
 *   one named in full, such as "America/New_York", in any letter case, or "UTC", as --tz takes it, or
 *   null, as shipped, for this computer's time zone (`./local-time.js`). getValidatorPayments reads no
 *   time zone: it takes the period in seconds.
 *
 * Usage:
 *
 * - Import or require the script in your Node.js file.  See for example, the file `./index.js`.
 *
 * - Call the function with parameters, here the whole of 2026 in UTC, from 2026-01-01 00:00:00 to
 *   2026-12-31 23:59:59:
 *
 *     getValidatorPayments(['<public-key>', '12345'], 1767225600, 1798761599, readConfig())
 *       .then(result => console.log(result))
 *       .catch(err => console.error(err));
 *
 * - Important Info about the Period: The script counts both its ends, to the second, and each block in
 *   the period in which it was finalized, since a block not yet final may still be dropped: a block made
 *   in a period's last minutes, and finalized after it, counts in the next. A slot's time is the genesis
 *   time plus slot_interval_seconds for each slot since, a whole second, so the period's slots run from
 *   the first at or after its first second to the last at or before its last second. Each state of the
 *   chain records the last epoch finalized, whose first slot's block, or the last before it, and every
 *   block before, were final then. So the script counts the blocks after the first slot of the epoch
 *   finalized in the state at the slot before the period's first, through the first slot of the one
 *   finalized in the state at its last slot, reading both from the beacon node, which must keep the
 *   chain's past states; a period that starts at or before genesis, with no slot before its first,
 *   counts from genesis's block, final from the start. A period not yet over, ending after the chain's
 *   newest block, counts only the blocks finalized so far, which the script logs before it scans and
 *   again above the totals, and its result says, with periodOver false; one that has not begun on the
 *   chain is refused. The command line reads the two seconds from a date and a time
 *   in a time zone (`./local-time.js`).
 *
 * - The function logs summaries to console and returns an object with periodOver, false when the period
 *   is not over, blocksCounted, the first and last slots of the range whose blocks it counted, either of
 *   which may hold no block, each with its time, as ISO 8601 writes a moment in UTC, such as
 *   "2026-01-01T00:00:00Z", or null when it counted none, and consensus and execution totals by address, each PLS as exact decimal text, such as "0.123456789": amounts are added up as BigInt, in
 *   gwei for withdrawals and in wei for fees, since a full exit's amount in gwei is above 2^53, the
 *   largest whole number a JavaScript number holds exactly.
 *
 * - A slot the beacon node answers with 404 has no block, as happens from time to time, and one it
 *   answers with 400, a request it calls invalid, as for a slot it cannot give; each is skipped, not
 *   asked again. A slot's block, the block a validator proposed in it and each of that block's
 *   receipts are asked again, each by itself, after any other failed answer; the genesis time, the
 *   chain's newest block, a state's finality and each validator, only after a rate limit (429), a
 *   server error (500 or above), or a request that fails or takes too long, any other answer that is not ok failing the
 *   run at once. A read still failing after every attempt fails the run.
 *
 * Note: This performs a heavy scan over potentially millions of slots. Use with caution to avoid API
 *       rate limits.
 *
 * Troubleshooting:
 *
 * If you get HTTP 429 response status code, then you have hit a rate limit and so you need to either
 * reduce the value of the `concurrency` property in `config.json`, or you need to switch to a different
 * RPC provider (configured in `config.json` as well).  See the `README.md` one directory level above
 * for a list of possible RPC providers.
 */

import { fileURLToPath } from "node:url";
import { readLaidSettings } from "crypto-price-fetchers/lib/settings-file";
import { settingsFolder } from "crypto-price-fetchers/lib/home-folders";
import { eip55 } from "crypto-price-fetchers/lib/repo-checks";
import { KINDS } from "crypto-price-fetchers/lib/settings-schema";
import { decimalFromRaw } from "crypto-price-fetchers/summ-csv";
import {
  fetchWithinTimeLimit,
  LONGEST_TIME_LIMIT_MS,
} from "crypto-price-fetchers/lib/time-limited-fetch";
import { ownSettingsFile } from "../lib/own-folder.js";
import { timeZoneNamed } from "./local-time.js";

/** The shipped defaults, beside this file, which git keeps: every setting, with its default. */
const SHIPPED_FILE = fileURLToPath(
  new URL("./config-example.json", import.meta.url),
);

/** How many times a failed request is tried again. */
const RETRIES = 4;

/** The longest retry_delay_ms: its wait after the last attempt but one, RETRIES times it, is one Node's timers keep. */
const LONGEST_RETRY_DELAY_MS = Math.floor(LONGEST_TIME_LIMIT_MS / RETRIES);

/** The kind of retry_delay_ms. */
const RETRY_DELAY_KIND = Object.freeze({
  type: "integer",
  minimum: 0,
  maximum: LONGEST_RETRY_DELAY_MS,
  description: `a whole number of milliseconds from 0 to ${LONGEST_RETRY_DELAY_MS}, so its longest wait, ${RETRIES} times it, is one Node's timers keep`,
});

/** The powers of ten from 1 to 10^15, the largest a JSON number holds exactly: gwei_to_pls's values. */
const POWERS_OF_TEN = Object.freeze(
  Array.from({ length: 16 }, (_, power) => 10 ** power),
);

/** The kind of gwei_to_pls: a power of ten, so a total in gwei is exact decimal PLS. */
const GWEI_TO_PLS_KIND = Object.freeze({
  type: "integer",
  enum: POWERS_OF_TEN,
  description:
    "a power of ten from 1 to 10^15: how many gwei make a PLS, 1000000000 on PulseChain",
});

/** The kind of timezone: a time zone named in full, as --tz takes it, or null for this computer's. */
const TIME_ZONE_KIND = Object.freeze({
  type: ["string", "null"],
  format: "time-zone",
  description:
    "a time zone named in full, such as America/New_York, or UTC, or null for this computer's time zone",
});

/** The formats the schema names that code checks: a time zone, as `timeZoneNamed` reads it. */
const SETTINGS_FORMATS = Object.freeze({
  "time-zone": (text) => timeZoneNamed(text) !== null,
});

/**
 * The JSON Schema of config.json: each setting the calculator reads, of
 * its kind, built from crypto-price-fetchers' kinds of value, every one
 * of which config.json may leave out, for the shipped default, and no
 * other key. timezone is read by the command line, `./index.js`,
 * alone: getValidatorPayments takes the period in seconds.
 */
export const SETTINGS_SCHEMA = Object.freeze({
  type: "object",
  additionalProperties: false,
  properties: {
    beacon_url: KINDS.url,
    rpc_url: KINDS.url,
    slot_interval_seconds: KINDS.wholeAbove0,
    gwei_to_pls: GWEI_TO_PLS_KIND,
    max_effective_balance: KINDS.wholeAbove0,
    slots_per_epoch: KINDS.wholeAbove0,
    concurrency: KINDS.wholeAbove0,
    retry_delay_ms: RETRY_DELAY_KIND,
    request_timeout_ms: KINDS.timeLimitMs,
    timezone: TIME_ZONE_KIND,
  },
});

/**
 * Reads the settings: the shipped defaults, with config.json laid over
 * them, once crypto-price-fetchers' shared reader, `readLaidSettings`,
 * has checked each file against its schema, every setting required of
 * the shipped defaults.
 *
 * @param {string|URL} [file] - The file laid over the shipped defaults: the user's `config.json`, in the tool's folder in the folder of the user's own files (`ownSettingsFile`), unless a caller names another, which each problem names as it is given; a missing one gives none
 * @param {string|URL} [shippedFile] - The shipped defaults: `config-example.json` beside this file, unless a test names another
 * @returns {Object} The settings, every one of them
 * @throws {Error} When a file cannot be read, is not JSON, or has a problem its schema finds, a setting the shipped defaults leave out among them, or the shipped defaults are missing, every problem listed
 */
export function readConfig(
  file = ownSettingsFile("get-validator-payments", settingsFolder),
  shippedFile = SHIPPED_FILE,
) {
  return readLaidSettings({
    shippedFile,
    ownFile: file,
    schema: SETTINGS_SCHEMA,
    formats: SETTINGS_FORMATS,
    shippedName: "get-validator-payments/config-example.json",
    ownName: file instanceof URL ? fileURLToPath(file) : file,
  });
}

/**
 * Sends a request and reads its whole answer, within the time limit,
 * request_timeout_ms. A
 * request whose answer, its body included, is not all there by then fails,
 * as one that gets no answer does, with an error that names its url
 * (crypto-price-fetchers' `fetchWithinTimeLimit`).
 *
 * @param {Object} scan - The scan: its settings
 * @param {string} url - The URL to fetch.
 * @param {Object} [options={}] - Fetch options.
 * @returns {Promise<Response>} The answer, its body read in full
 * @throws {Error} When the request fails, or its answer is not all there in time
 */
function fetchWithTimeout(scan, url, options = {}) {
  return fetchWithinTimeLimit(url, options, {
    timeoutMs: scan.config.request_timeout_ms,
  });
}

/** How the retries wait and print, unless a test hands in its own. */
const RETRY_IO = Object.freeze({
  wait: (ms) => new Promise((resolve) => setTimeout(resolve, ms)),
  log: (value) => console.log(value),
  warn: (line) => console.error(line),
});

/**
 * A utility function to retry an async operation up to a specified number of times.
 * Logs success after retries if applicable.
 * @param {Function} fn - The async function to retry.
 * @param {number} retries - Number of retries.
 * @param {string} context - Context for logging (e.g., 'processing slot 123'), or '' for none.
 * @param {number} delayMs - The wait before the next attempt, times the attempt: the settings' retry_delay_ms.
 * @param {{wait: function(number): Promise<void>, log: function(*): void, warn: function(string): void}} [io=RETRY_IO] - How it waits, logs a whole error or a success after a failure, and warns of a failed attempt: a timer and the console, unless a test reads them
 * @returns {Promise<any>} The result of the function.
 */
export async function retry(fn, retries, context, delayMs, io = RETRY_IO) {
  let lastError;
  let attempt = 1;
  for (; attempt <= retries + 1; attempt++) {
    try {
      const result = await fn();
      if (attempt > 1) {
        io.log(
          `Retry succeeded on attempt ${attempt}${context ? ` for ${context}` : ""}`,
        );
      }
      return result;
    } catch (error) {
      lastError = error;
      io.log(error); // The whole error, with what its message leaves out
      const another = attempt <= retries;
      io.warn(
        `Retry attempt ${attempt} failed${context ? ` for ${context}` : ""}.${another ? " Retrying..." : ""}`,
      );
      // The wait grows by delayMs with each attempt, and none follows the
      // last
      if (another) await io.wait(delayMs * attempt);
    }
  }
  throw new Error(
    `Fatal error: Crucial data could not be obtained after ${retries + 1} attempts${context ? ` for ${context}` : ""}. Please check your network connection and API conditions. Last error: ${lastError.message}`,
  );
}

/**
 * Sends a json-rpc request to the execution layer's endpoint.
 *
 * @param {Object} scan - The scan: its settings
 * @param {string} method - The method
 * @param {Array} params - Its parameters
 * @returns {Promise<Response>} The answer, its body read in full (`fetchWithTimeout`)
 */
function rpcRequest(scan, method, params) {
  return fetchWithTimeout(scan, scan.config.rpc_url, {
    method: "POST",
    body: JSON.stringify({ jsonrpc: "2.0", method, params, id: 1 }),
    headers: { "Content-Type": "application/json" },
  });
}

/**
 * Fetches the gas used for a transaction via RPC, asking again, by
 * itself, a read that fails.
 * @param {Object} scan - The scan: its settings, and how it retries
 * @param {string} txHash - The transaction hash.
 * @returns {Promise<bigint>} The gas used as BigInt.
 */
async function getGasUsed(scan, txHash) {
  return scan.retrying(async () => {
    try {
      const res = await rpcRequest(scan, "eth_getTransactionReceipt", [txHash]);
      if (!res.ok) {
        throw new Error(
          `HTTP error! Status: ${res.status} for txHash: ${txHash}`,
        );
      }
      const data = await res.json();
      if (data.error) {
        throw new Error(
          `RPC error: ${data.error.message} for txHash: ${txHash}`,
        );
      }
      /*-
       *  A mined transaction has a receipt, so an endpoint that gives none
       *  is behind or failing, and is asked again.
       */
      if (!data.result) {
        throw new Error(`No receipt for txHash: ${txHash}`);
      }
      return BigInt(data.result.gasUsed);
    } catch (error) {
      console.error(`Error fetching gas used for ${txHash}:`, error.message);
      throw error;
    }
  }, `fetching gas used for tx ${txHash}`);
}

/**
 * Fetches an answer of the beacon node's api that the run cannot go on
 * without. A rate limit or a server error may pass, so it is asked again;
 * any other answer that is not ok fails the run at once.
 *
 * @param {Object} scan - The scan: its settings, and how it retries
 * @param {string} path - The api's path, such as `/eth/v1/beacon/genesis`
 * @param {string} what - What it gives, for the errors and the retries' log
 * @returns {Promise<Object>} The answer's JSON
 * @throws {Error} When the answer is not ok, or no attempt gets one
 */
async function fetchBeaconJson(scan, path, what) {
  const response = await scan.retrying(async () => {
    const answer = await fetchWithTimeout(
      scan,
      `${scan.config.beacon_url}${path}`,
    );
    if (answer.status === 429 || answer.status >= 500) {
      throw new Error(`HTTP error! Status: ${answer.status} for ${what}`);
    }
    return answer;
  }, `fetching ${what}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch ${what}: HTTP ${response.status}`);
  }
  return response.json();
}

/**
 * Fetches the beacon chain's genesis time.
 *
 * @param {Object} scan - The scan: its settings, and how it retries
 * @returns {Promise<number>} The genesis time, in unix seconds
 */
async function fetchGenesis(scan) {
  const genesisData = await fetchBeaconJson(
    scan,
    "/eth/v1/beacon/genesis",
    "genesis",
  );
  return parseInt(genesisData.data.genesis_time, 10);
}

/**
 * Fetches the slot of the beacon chain's newest block, its head.
 *
 * @param {Object} scan - The scan: its settings, and how it retries
 * @returns {Promise<number>} The slot
 */
async function fetchHeadSlot(scan) {
  const head = await fetchBeaconJson(
    scan,
    "/eth/v1/beacon/headers/head",
    "the chain's newest block",
  );
  return parseInt(head.data.header.message.slot, 10);
}

/**
 * Fetches the last epoch finalized as of the beacon chain's state at a
 * slot: the block at that epoch's first slot, or the last before it, and
 * every block before, were final in that state. A node gives a past
 * state only when it keeps the chain's past states.
 *
 * @param {Object} scan - The scan: its settings, and how it retries
 * @param {number} slot - The state's slot
 * @returns {Promise<number>} The epoch
 */
async function fetchFinalizedEpoch(scan, slot) {
  const checkpoints = await fetchBeaconJson(
    scan,
    `/eth/v1/beacon/states/${slot}/finality_checkpoints`,
    `the finality of the state at slot ${slot}`,
  );
  return parseInt(checkpoints.data.finalized.epoch, 10);
}

/**
 * Works out the slots of the blocks finalized in a period. Each state of
 * the beacon chain records the last epoch finalized; its first slot's
 * block, or the last before it, and every block before, were final then.
 * So the blocks finalized in the period are those after the first slot of
 * the last epoch finalized before its first slot, through the first slot
 * of the last finalized by its last slot, or by the chain's newest block
 * when that comes first.
 *
 * @param {Object} scan - The scan: its settings, and how it retries
 * @param {number} startSlot - The period's first slot
 * @param {number} endSlot - The period's last slot
 * @param {number} headSlot - The slot of the chain's newest block
 * @returns {Promise<{firstSlot: number, lastSlot: number}>} The first and last slots counted; none when firstSlot is past lastSlot
 */
async function finalizedInPeriod(scan, startSlot, endSlot, headSlot) {
  const epochSlots = scan.config.slots_per_epoch;
  // Genesis is final from the start, so a period that starts at it, or
  // before, counts from its block
  const firstSlot =
    startSlot === 0
      ? 0
      : (await fetchFinalizedEpoch(scan, startSlot - 1)) * epochSlots + 1;
  const lastSlot =
    (await fetchFinalizedEpoch(scan, Math.min(endSlot, headSlot))) * epochSlots;
  return { firstSlot, lastSlot };
}

/**
 * Writes a slot's time as ISO 8601 writes a moment in UTC, to the second,
 * since every slot starts on a whole second.
 *
 * @param {number} genesis - The genesis time, in unix seconds
 * @param {number} slot - The slot
 * @param {number} slotSeconds - The length of a slot, slot_interval_seconds
 * @returns {string} The time, written "YYYY-MM-DDTHH:MM:SSZ"
 */
function slotIsoTime(genesis, slot, slotSeconds) {
  return new Date((genesis + slot * slotSeconds) * 1000)
    .toISOString()
    .replace(".000Z", "Z");
}

/**
 * Writes a slot's time as a clock on UTC shows it.
 *
 * @param {number} genesis - The genesis time, in unix seconds
 * @param {number} slot - The slot
 * @param {number} slotSeconds - The length of a slot, slot_interval_seconds
 * @returns {string} The time, written "YYYY-MM-DD HH:MM:SS"
 */
function slotTimeText(genesis, slot, slotSeconds) {
  return slotIsoTime(genesis, slot, slotSeconds).slice(0, 19).replace("T", " ");
}

/**
 * The blocks a run counted, as its result gives them: the first and last
 * slots of the range whose blocks it counted, either of which may hold no
 * block, each with its time, as ISO 8601 writes a moment in UTC.
 *
 * @param {number} genesis - The genesis time, in unix seconds
 * @param {number} slotSeconds - The length of a slot, slot_interval_seconds
 * @param {{firstSlot: number, lastSlot: number}} slots - The first and last slots counted; none when firstSlot is past lastSlot
 * @returns {?{firstSlot: number, lastSlot: number, firstSlotTime: string, lastSlotTime: string}} The blocks counted, or null when there are none
 */
function blocksCountedOf(genesis, slotSeconds, { firstSlot, lastSlot }) {
  if (firstSlot > lastSlot) return null;
  return {
    firstSlot,
    lastSlot,
    firstSlotTime: slotIsoTime(genesis, firstSlot, slotSeconds),
    lastSlotTime: slotIsoTime(genesis, lastSlot, slotSeconds),
  };
}

/**
 * Fetches each validator's index, public key, withdrawal address, and the
 * first slot of its withdrawable epoch, from which its full exit can come:
 * a slot past any for a validator that has not exited, whose withdrawable
 * epoch is the beacon chain's far future, 2^64 - 1.
 *
 * @param {Object} scan - The scan: its settings, and how it retries
 * @param {string[]} ids - The validators, by public key or index
 * @returns {Promise<{validators: Object, indicesSet: Set<number>}>} The validators found, by index, and their indices
 */
async function fetchValidators(scan, ids) {
  const validators = {};
  const indicesSet = new Set();
  for (const id of ids) {
    const res = await scan.retrying(async () => {
      const response = await fetchWithTimeout(
        scan,
        `${scan.config.beacon_url}/eth/v1/beacon/states/finalized/validators/${id}`,
      );
      // A rate limit or a server error may pass, so it is asked again
      if (response.status === 429 || response.status >= 500) {
        throw new Error(
          `HTTP error! Status: ${response.status} for validator: ${id}`,
        );
      }
      return response;
    }, `fetching validator ${id}`);
    // A validator left out would leave its payments out of the totals, so
    // one the node does not know, or cannot give, stops the run
    if (!res.ok) {
      throw new Error(`Failed to fetch validator ${id}: HTTP ${res.status}`);
    }
    const data = await res.json();
    const valData = data.data;
    const index = parseInt(valData.index, 10);
    validators[index] = {
      withdrawableSlot:
        Number(valData.validator.withdrawable_epoch) *
        scan.config.slots_per_epoch,
    };
    indicesSet.add(index);
  }
  return { validators, indicesSet };
}

/**
 * The payments a block's withdrawals make to the validators named, each by
 * validator and withdrawal address, in PLS. A withdrawal before the
 * validator's withdrawable epoch counts in full; its full exit, at or after
 * that epoch, counts only what it pays above the stake, none when less.
 *
 * @param {Object} scan - The scan: its settings and validators
 * @param {number} slot - The block's slot
 * @param {Array<Object>} withdrawals - The block's withdrawals
 * @returns {Array<{index: number, address: string, amount: bigint}>} The payments, in gwei
 */
function slotWithdrawals(scan, slot, withdrawals) {
  const stake =
    BigInt(scan.config.max_effective_balance) * BigInt(scan.config.gwei_to_pls);
  const payments = [];
  for (const wd of withdrawals) {
    const index = parseInt(wd.validator_index, 10);
    if (!scan.indicesSet.has(index)) continue;
    const withdrawn = BigInt(wd.amount);
    const isFullExit = slot >= scan.validators[index].withdrawableSlot;
    const amount = !isFullExit
      ? withdrawn
      : withdrawn > stake
        ? withdrawn - stake
        : 0n;
    payments.push({ index, address: eip55(wd.address), amount });
  }
  return payments;
}

/**
 * Adds up the tips a block's transactions paid its proposer. A
 * receipt that cannot be read after every attempt fails the slot, rather
 * than leaving its transaction's tip out.
 *
 * @param {Object} scan - The scan: its settings, and how it retries
 * @param {Object} b - The execution block, with its transactions
 * @returns {Promise<bigint>} The fees, in wei
 */
async function blockPriorityFees(scan, b) {
  const baseFee = BigInt(b.baseFeePerGas ?? "0x0");
  let prioritySum = 0n;
  for (const tx of b.transactions) {
    // A legacy transaction names a gas price alone, which is both its fee
    // cap and its priority fee, so its tip is its gas price less the base
    // fee.
    const maxPriority = BigInt(tx.maxPriorityFeePerGas ?? tx.gasPrice ?? "0x0");
    const maxFee = BigInt(tx.maxFeePerGas ?? tx.gasPrice ?? "0x0");
    const tip = maxPriority < maxFee - baseFee ? maxPriority : maxFee - baseFee;
    const gasUsed = await getGasUsed(scan, tx.hash);
    prioritySum += tip * gasUsed;
  }
  return prioritySum;
}

/**
 * The tips of a block a validator named proposed, and its fee
 * recipient.
 *
 * @param {Object} scan - The scan: its settings, and how it retries
 * @param {number} slot - The block's slot
 * @param {?Object} payload - The block's execution payload
 * @returns {Promise<?{feeRecipient: string, amount: bigint}>} The fees, in wei, or null when the block has no payload
 */
async function proposalTips(scan, slot, payload) {
  // Safely access execution_payload with optional chaining; skip if undefined
  if (!payload) {
    console.log(
      `Skipping execution layer processing for slot ${slot}: execution_payload undefined`,
    );
    return null;
  }
  const blockNumber = parseInt(payload.block_number, 10);
  const feeRecipient = eip55(payload.fee_recipient);

  /*-
   *  Fetch the execution block details, asking again, by itself, a read
   *  that fails.
   */
  const block = await scan.retrying(async () => {
    const rpcRes = await rpcRequest(scan, "eth_getBlockByNumber", [
      `0x${blockNumber.toString(16)}`,
      true,
    ]);
    if (!rpcRes.ok) {
      throw new Error(
        `HTTP error! Status: ${rpcRes.status} for block: ${blockNumber}`,
      );
    }
    const answer = await rpcRes.json();
    /*-
     *  The block a validator proposed is on the chain, so an endpoint that
     *  cannot give it is behind or failing, and is asked again.
     */
    if (answer.error || !answer.result) {
      throw new Error(
        `RPC error for block ${blockNumber}: ${answer.error ? answer.error.message : "No result"}`,
      );
    }
    return answer.result;
  }, `fetching block ${blockNumber}`);

  return { feeRecipient, amount: await blockPriorityFees(scan, block) };
}

/**
 * Adds one slot's payments to the totals: its block's withdrawals, and
 * its tips when a validator named proposed it, once every read
 * of the slot has succeeded.
 *
 * @param {Object} scan - The scan: its settings, validators, and how it retries
 * @param {number} slot - The slot
 * @param {{consensus: Object<string, bigint>, execution: Object<string, bigint>}} totals - The totals by address: in gwei, and in wei
 */
async function processSlot(scan, slot, totals) {
  try {
    const blockData = await scan.retrying(async () => {
      const blockRes = await fetchWithTimeout(
        scan,
        `${scan.config.beacon_url}/eth/v1/beacon/blocks/${slot}`,
      );
      if (blockRes.ok) return blockRes.json();
      // For 404, log explanation without throwing (no retry needed, as no block exists)
      if (blockRes.status === 404) {
        console.log(
          `HTTP error! Status: ${blockRes.status} for slot: ${slot} - No block exists for this slot; it is normal that this happens from time to time.`,
        );
        return null;
      }
      // For 400 error (e.g., for invalid/negative slot), do not retry as the slot doesn't exist
      if (blockRes.status === 400) {
        console.log(`Skipping non-existent slot ${slot} (HTTP 400)`);
        return null;
      }
      throw new Error(
        `HTTP error! Status: ${blockRes.status} for slot: ${slot}`,
      );
    }, `processing slot ${slot}`);
    if (blockData === null) return;
    const message = blockData.data.message;
    const body = message.body;
    const proposer = parseInt(message.proposer_index, 10);

    // A block with no withdrawals, the common case, pays nothing on the consensus layer
    const withdrawn = slotWithdrawals(
      scan,
      slot,
      body.execution_payload?.withdrawals ?? [],
    );
    const tips = scan.indicesSet.has(proposer)
      ? await proposalTips(scan, slot, body.execution_payload)
      : null;

    /*-
     *  Nothing is added before every read of the slot has succeeded, so a
     *  slot that fails adds nothing.
     */
    for (const { address, amount } of withdrawn) {
      totals.consensus[address] = (totals.consensus[address] ?? 0n) + amount;
    }
    if (tips !== null) {
      totals.execution[tips.feeRecipient] =
        (totals.execution[tips.feeRecipient] ?? 0n) + tips.amount;
    }
  } catch (error) {
    console.error(`Error processing slot ${slot}:`, error.message);
    throw error;
  }
}

/**
 * Waits for every slot of a batch, then fails, with the first slot's error,
 * if any slot had a read, its block, the block a validator proposed in it
 * or a receipt of that block, that failed every attempt, since totals that
 * left it out would be short.
 *
 * @param {Array<Promise<void>>} batch - The slots being read
 */
async function settleBatch(batch) {
  const results = await Promise.allSettled(batch);
  const failure = results.find((result) => result.status === "rejected");
  if (failure) {
    throw failure.reason;
  }
}

/**
 * Scans the slots, as many at once as the settings allow, logging its
 * progress. Each read of a slot, its block, the block a validator
 * proposed in it and each of that block's receipts, is asked again by
 * itself, up to the attempts `retry` makes, so a read that fails costs
 * no other read of the slot another request. A slot with a read that
 * fails every attempt fails the scan, once the slots read with it are
 * done.
 *
 * @param {Object} scan - The scan: its settings, validators, and how it retries
 * @param {number} startSlot - The first slot
 * @param {number} endSlot - The last slot
 * @param {{consensus: Object<string, bigint>, execution: Object<string, bigint>}} totals - The totals by address: in gwei, and in wei
 */
async function scanSlots(scan, startSlot, endSlot, totals) {
  // Set up progress tracking for the slot scan
  const totalSlots = endSlot - startSlot + 1;
  let processedSlots = 0;
  console.log(`Starting scan of ${totalSlots} slots...`);
  const progressInterval = setInterval(() => {
    console.log(
      `Progress: Processed ${processedSlots} / ${totalSlots} slots (${((processedSlots / totalSlots) * 100).toFixed(2)}%)`,
    );
  }, 4000); // Every 4 seconds (average of 3-5)

  try {
    // Scan slots with concurrency; settleBatch fails the scan on a slot it could not read
    let activePromises = [];
    for (let slot = startSlot; slot <= endSlot; slot++) {
      // Skip negative slots (though clamped earlier, added for safety)
      if (slot < 0) {
        console.log(`Skipping invalid negative slot: ${slot}`);
        continue;
      }

      activePromises.push(processSlot(scan, slot, totals));

      if (activePromises.length >= scan.config.concurrency) {
        await settleBatch(activePromises);
        processedSlots += activePromises.length;
        activePromises = [];
      }
    }

    // Wait for any remaining promises in the batch
    if (activePromises.length > 0) {
      await settleBatch(activePromises);
      processedSlots += activePromises.length;
    }
  } finally {
    // Stopped on failure too, or the progress line would keep the process running
    clearInterval(progressInterval);
  }
  console.log(
    `Scan complete: Processed ${processedSlots} / ${totalSlots} slots (100.00%)`,
  );
}

/** A PLS's decimal places in wei, the unit an execution block gives fees in. */
const WEI_DECIMALS = 18;

/**
 * Writes totals held in a unit smaller than a PLS as exact decimal PLS.
 *
 * @param {Object<string, bigint>} totals - The totals by address, in the unit
 * @param {number} decimals - How many decimal places of a PLS the unit is
 * @returns {Object<string, string>} The totals by address, in PLS, as decimal text
 */
function plsTexts(totals, decimals) {
  return Object.fromEntries(
    Object.entries(totals).map(([address, amount]) => [
      address,
      decimalFromRaw(amount, decimals),
    ]),
  );
}

/**
 * Calculates validator payments for consensus and execution layers on PulseChain.
 *
 * Scans the beacon chain slots whose blocks were finalized in the period, since a block counts in the period in
 * which it was finalized, to sum consensus withdrawals (less the stake a full exit returns) and execution tips from
 * proposed blocks. Groups totals by withdrawal address (consensus) and
 * fee recipient address (execution).
 *
 * Supports validator IDs as either public keys (e.g., '0xabc...') or indices (e.g., '12345').
 *
 * @param {string[]} ids - Array of validator IDs: public keys (e.g., '0xabc...') or indices (e.g., '12345').
 * @param {number} firstSecond - The period's first second, counted, a whole number of seconds since 1970-01-01 00:00:00 UTC
 * @param {number} lastSecond - The period's last second, counted, a whole number of seconds since 1970-01-01 00:00:00 UTC
 * @param {Object} [config=readConfig()] - The settings, every one of them, as readConfig gives them
 * @returns {Promise<{periodOver: boolean, blocksCounted: ?{firstSlot: number, lastSlot: number, firstSlotTime: string, lastSlotTime: string}, consensus: Object.<string, string>, execution: Object.<string, string>}>}
 *          Whether the period is over: false when it ends after the chain's newest block, so that only the
 *          blocks finalized so far are counted; the first and last slots of the range whose blocks were
 *          counted, either of which may hold no block, each with its time, as ISO 8601 writes a moment in UTC,
 *          such as "2026-01-01T00:00:00Z", or null when none was;
 *          and the consensus and execution totals by address, in PLS, as exact decimal text.
 * @throws {Error} When the first or last second is no whole number of seconds, before anything is asked; when no
 *         slot lies in the period, once the genesis time is read; when the period has not begun on the chain, once
 *         its newest block is read; at once, when the beacon node answers the genesis time, the chain's newest
 *         block, a state's finality or a validator with a status that is not ok, other than a rate limit (429) or a
 *         server error (500 or above), as for a past state it does not keep or a validator it does not know; when no
 *         validator is named; or when the genesis time, the chain's newest block, a state's finality, a validator, a
 *         block or a receipt cannot be read after every attempt, since totals that left its payments out would be
 *         short
 */
export async function getValidatorPayments(
  ids,
  firstSecond,
  lastSecond,
  config = readConfig(),
) {
  try {
    if (
      !Number.isSafeInteger(firstSecond) ||
      !Number.isSafeInteger(lastSecond)
    ) {
      throw new Error(
        "The period's first and last seconds must each be a whole number of seconds since 1970.",
      );
    }

    const settings = {
      config,
      retrying: (fn, context) =>
        retry(fn, RETRIES, context, config.retry_delay_ms),
    };

    // Fetch genesis time with retries
    const genesis = await fetchGenesis(settings);

    // The first slot at or after the first second, clamped to 0, since a
    // slot before genesis does not exist and would cause API errors
    const startSlot = Math.max(
      0,
      Math.ceil((firstSecond - genesis) / config.slot_interval_seconds),
    );
    // The last slot at or before the last second, which is counted
    const endSlot = Math.floor(
      (lastSecond - genesis) / config.slot_interval_seconds,
    );

    if (startSlot > endSlot) {
      throw new Error(
        "No slot lies in the period: it ends before the chain's first slot, lies between two slots, or starts after it ends.",
      );
    }

    // A block counts in the period in which it was finalized, since one
    // not yet final may still be dropped: one made in a period's last
    // minutes, and finalized after it, counts in the next period
    const headSlot = await fetchHeadSlot(settings);
    const timeOf = (slot) =>
      slotTimeText(genesis, slot, config.slot_interval_seconds);
    if (startSlot - 1 > headSlot) {
      throw new Error(
        `The period has not begun on the chain: it starts after the chain's newest block, in slot ${headSlot}, at ${timeOf(headSlot)} UTC.`,
      );
    }
    const finalized = await finalizedInPeriod(
      settings,
      startSlot,
      endSlot,
      headSlot,
    );
    const { firstSlot, lastSlot } = finalized;
    // A period not over is said to be so before the scan, and again just
    // above the totals, since a long scan's progress lines would otherwise
    // leave the first far above them, and in the result
    const notOver = endSlot > headSlot;
    if (notOver) {
      console.log(
        `The period is not over: the chain's newest block is in slot ${headSlot}, at ${timeOf(headSlot)} UTC, so only the blocks finalized so far are counted.`,
      );
    }
    const anyFinalized = firstSlot <= lastSlot;
    console.log(
      anyFinalized
        ? `The period's blocks are those finalized in it: slots ${firstSlot} through ${lastSlot}, made from ${timeOf(firstSlot)} through ${timeOf(lastSlot)} UTC.`
        : `No block was finalized in the period${notOver ? " so far" : ""}.`,
    );

    // Get validator info with retries for each fetch
    const { validators, indicesSet } = await fetchValidators(settings, ids);
    if (indicesSet.size === 0) {
      throw new Error("No valid validators found.");
    }

    // Totals by address for consensus and execution layers: in gwei, and
    // in wei
    const totals = { consensus: {}, execution: {} };
    if (anyFinalized) {
      await scanSlots(
        { ...settings, validators, indicesSet },
        firstSlot,
        lastSlot,
        totals,
      );
    }
    const paid = {
      consensus: plsTexts(
        totals.consensus,
        String(config.gwei_to_pls).length - 1,
      ),
      execution: plsTexts(totals.execution, WEI_DECIMALS),
    };

    // Output summary (consensus and execution totals by address)
    if (notOver) {
      console.log(
        "These totals count only the blocks finalized so far: the period is not over.",
      );
    }
    console.log(
      "Consensus Layer Payments by Withdrawal Address (PLS):",
      paid.consensus,
    );
    console.log(
      "Execution Layer Payments by Fee Recipient Address (PLS):",
      paid.execution,
    );
    return {
      periodOver: !notOver,
      blocksCounted: blocksCountedOf(
        genesis,
        config.slot_interval_seconds,
        finalized,
      ),
      ...paid,
    };
  } catch (error) {
    console.error("Fatal error in getValidatorPayments:", error.message);
    throw error; // Rethrow for caller handling
  }
}
