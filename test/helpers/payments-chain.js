/**
 * The stand-in chain the tests of the payments calculator share: a day of
 * hour-long slots, one validator of the tests' and another, and blocks
 * that pay nothing unless a test says otherwise; and `paymentsFrom`, which
 * runs the calculator against such a chain.
 * @module test/helpers/payments-chain
 *
 * Genesis is midnight UTC a day before the day the tests ask about,
 * 2026-01-01, so with hour-long slots that day's midnight is slot 24 and
 * the next day's is slot 48. An epoch is a slot long, in the stand-in and
 * in `paymentsConfig`, and each block is final in its own slot, so that a
 * period counts its own slots, unless a test sets a lag or a longer
 * epoch. Every slot from 24 to 48 has a block the other validator
 * proposed, with no withdrawals, so a run over that day in UTC that counts
 * its own slots asks for no block that does not exist unless a test leaves
 * one out; a slot outside 24 to 48 that a test gives no block, which a run
 * over another period, or with a lag or a longer epoch, asks for, is
 * answered 404, as a slot with no block is.
 */

import { getValidatorPayments } from "../../get-validator-payments/fetch-validator-payments.js";
import { startStandInPulseChain } from "./stand-in-pulsechain.js";

/** The period the tests ask about, as the command line takes it with --tz UTC: the whole of 2026-01-01, both ends counted. */
export const START = "2026-01-01 00:00:00";
export const END = "2026-01-01 23:59:59";

/** The same period as `getValidatorPayments` takes it, in seconds since 1970: slot 24's time, and a second before slot 48's. */
export const FIRST_SECOND = Date.UTC(2026, 0, 1) / 1000;
export const LAST_SECOND = Date.UTC(2026, 0, 2) / 1000 - 1;

/** The genesis time: midnight UTC on the day before the period's, in unix seconds. */
const GENESIS = Date.UTC(2025, 11, 31) / 1000;

/** The slots of the day asked about, and of the next day's midnight. */
export const FIRST_SLOT = 24;
export const LAST_SLOT = 48;

/**
 * The blocks a run over the day asked about counts, as the calculator's
 * result gives them, when each block is final in its own slot: those of
 * slots 24 to 47, each slot with its time in UTC.
 */
export const DAY_COUNTED = Object.freeze({
  firstSlot: 24,
  lastSlot: 47,
  firstSlotTime: "2026-01-01T00:00:00Z",
  lastSlotTime: "2026-01-01T23:00:00Z",
});

/** The withdrawal address of the tests' validator. */
export const WITHDRAWAL_ADDRESS = `0x${"aa".repeat(20)}`;

/** The fee recipient of the blocks the tests' validator proposes. */
export const FEE_RECIPIENT = `0x${"fe".repeat(20)}`;

/** The two addresses, in EIP-55's mixed case, as the calculator writes them. */
export const WITHDRAWAL_ADDRESS_EIP55 =
  "0xaAaAaAaaAaAaAaaAaAAAAAAAAaaaAaAaAaaAaaAa";
export const FEE_RECIPIENT_EIP55 = "0xfefeFEFeFEFEFEFEFeFefefefefeFEfEfefefEfe";

/** The tests' validator, and another. */
export const OURS = {
  index: 7,
  pubkey: `0x${"a7".repeat(48)}`,
  withdrawalCredentials: `0x01${"0".repeat(22)}${"aa".repeat(20)}`,
};
export const OTHER = {
  index: 9,
  pubkey: `0x${"b9".repeat(48)}`,
  withdrawalCredentials: `0x01${"0".repeat(22)}${"bb".repeat(20)}`,
};

/**
 * Writes an amount of gwei as json-rpc writes wei: a hex quantity.
 *
 * @param {number} amount - The gwei
 * @returns {string} The wei, in hex
 */
export function gwei(amount) {
  return `0x${(BigInt(amount) * 10n ** 9n).toString(16)}`;
}

/**
 * Builds the stand-in chain, with the blocks and answers a test adds.
 *
 * @param {Object} [parts] - What the test adds: `blocks`, `executionBlocks`, `receipts`, `failures`, `headSlot`, `slotsPerEpoch`, `finalityLag` and `statesNotKept`, as `startStandInPulseChain` takes them, and `validators`, in place of the tests' validator and the other
 * @returns {Object} The chain
 */
export function paymentsChain({
  blocks = {},
  executionBlocks = {},
  receipts = {},
  failures = {},
  headSlot,
  slotsPerEpoch,
  finalityLag,
  statesNotKept,
  validators = [OURS, OTHER],
} = {}) {
  const quiet = {};
  for (let slot = FIRST_SLOT; slot <= LAST_SLOT; slot++) {
    quiet[slot] = { proposer: OTHER.index };
  }
  return {
    genesisTime: GENESIS,
    validators,
    blocks: { ...quiet, ...blocks },
    executionBlocks,
    receipts,
    failures,
    headSlot,
    slotsPerEpoch,
    finalityLag,
    statesNotKept,
  };
}

/**
 * The settings a run against the stand-in takes, every one of them:
 * hour-long slots, an epoch a slot, as in the stand-in, so a block is
 * final in its own slot and epoch 32 starts at slot 32; a stake of 32 PLS, which keeps the tests' amounts short;
 * retries a millisecond apart; the shipped time limit on a request; and
 * the shipped time zone, null, this computer's.
 *
 * @param {{beaconUrl: string, rpcUrl: string}} standIn - The stand-in
 * @returns {Object} The settings, as readConfig gives them
 */
export function paymentsConfig(standIn) {
  return {
    beacon_url: standIn.beaconUrl,
    rpc_url: standIn.rpcUrl,
    slot_interval_seconds: 3600,
    gwei_to_pls: 1000000000,
    max_effective_balance: 32,
    slots_per_epoch: 1,
    concurrency: 8,
    retry_delay_ms: 1,
    request_timeout_ms: 30000,
    timezone: null,
  };
}

/**
 * Runs the calculator against a stand-in chain, then stops the stand-in.
 *
 * @param {Object} chain - The stand-in chain
 * @param {Object} [run] - The validators, and the period's first and last seconds, if not the tests' validator over the tests' day
 * @returns {Promise<{result: Object, asked: string[]}>} What it returned, and the paths it asked
 */
export async function paymentsFrom(
  chain,
  { ids = [String(OURS.index)], first = FIRST_SECOND, last = LAST_SECOND } = {},
) {
  const standIn = await startStandInPulseChain(chain);
  try {
    const result = await getValidatorPayments(
      ids,
      first,
      last,
      paymentsConfig(standIn),
    );
    return { result, asked: standIn.asked };
  } finally {
    await standIn.close();
  }
}
