/**
 * Tests of the period the payments calculator, `getValidatorPayments`
 * (`get-validator-payments/fetch-validator-payments.js`), counts: from its
 * first second to its last, both counted, to the second, each in seconds
 * since 1970 in UTC, each block in the period in which it was finalized,
 * run against a stand-in beacon node and rpc endpoint served on this
 * computer (`helpers/stand-in-pulsechain.js`).
 * @module test/validator-payments-period.test
 *
 * The stand-in's slots are an hour long, from genesis a day before the
 * tests' day, 2026-01-01, so that day's midnight is slot 24, a slot's time
 * is `FIRST_SECOND` plus an hour for each slot after 24, and the tests' day
 * ends a second before slot 48 (`helpers/payments-chain.js`). An epoch is
 * a slot long, each block is final in its own slot, and the chain's newest
 * block lies past every slot, unless a test says otherwise
 * (`slotsPerEpoch`, `finalityLag`, `headSlot`).
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { getValidatorPayments } from "../get-validator-payments/fetch-validator-payments.js";
import {
  DAY_COUNTED,
  FIRST_SECOND,
  LAST_SECOND,
  OTHER,
  OURS,
  paymentsChain,
  paymentsConfig,
  paymentsFrom,
  WITHDRAWAL_ADDRESS,
  WITHDRAWAL_ADDRESS_EIP55,
} from "./helpers/payments-chain.js";
import { startStandInPulseChain } from "./helpers/stand-in-pulsechain.js";

/** An hour, a slot of the stand-in's, and a day, in seconds. */
const HOUR = 3600;
const DAY = 24 * HOUR;

/**
 * The slots whose blocks a run asked for, in order.
 *
 * @param {string[]} asked - The paths the stand-in was asked
 * @returns {number[]} The slots
 */
function slotsAsked(asked) {
  return asked
    .filter((path) => path.includes("/eth/v1/beacon/blocks/"))
    .map((path) => Number(path.split("/").pop()))
    .sort((a, b) => a - b);
}

/**
 * The whole numbers from one to another, both counted.
 *
 * @param {number} first - The first
 * @param {number} last - The last
 * @returns {number[]} The numbers
 */
function range(first, last) {
  return Array.from({ length: last - first + 1 }, (_, i) => first + i);
}

/**
 * A block another validator proposed, which pays a validator a withdrawal.
 *
 * @param {{index: number}} validator - The validator paid
 * @param {number} pls - The amount, in PLS
 * @returns {Object} The block, as the stand-in takes it
 */
function withdrawalTo(validator, pls) {
  return {
    proposer: OTHER.index,
    withdrawals: [
      {
        validator_index: String(validator.index),
        amount: String(pls * 1000000000),
        address: WITHDRAWAL_ADDRESS,
      },
    ],
  };
}

describe("getValidatorPayments, its period", () => {
  it("asks the genesis time, the chain's newest block, the finality of the states at the slot before the period and at its last, and the validator first, then the slot of each hour from the period's first second to its last, 23:59:59", async () => {
    const { asked } = await paymentsFrom(paymentsChain());
    assert.deepEqual(asked.slice(0, 5), [
      "/beacon-api/eth/v1/beacon/genesis",
      "/beacon-api/eth/v1/beacon/headers/head",
      "/beacon-api/eth/v1/beacon/states/23/finality_checkpoints",
      "/beacon-api/eth/v1/beacon/states/47/finality_checkpoints",
      `/beacon-api/eth/v1/beacon/states/finalized/validators/${OURS.index}`,
    ]);
    assert.deepEqual(slotsAsked(asked.slice(5)), range(24, 47));
  });

  it("leaves out a payment a second after the period's last second", async () => {
    // Slot 48 is the next day's midnight, a second after 23:59:59
    const { result } = await paymentsFrom(
      paymentsChain({
        blocks: {
          48: {
            proposer: OTHER.index,
            withdrawals: [
              {
                validator_index: String(OURS.index),
                amount: "3000000000",
                address: WITHDRAWAL_ADDRESS,
              },
            ],
          },
        },
      }),
    );
    assert.deepEqual(result.consensus, {});
  });

  it("counts a payment in the slot at the period's first second and one in the slot at its last, and neither when the period starts a second later and ends a second sooner", async () => {
    // 1, 2, 4 and 8 PLS in slots 24, 25, 40 and 41, so each total shows
    // which slots it holds
    const paying = (amount) => ({
      proposer: OTHER.index,
      withdrawals: [
        {
          validator_index: String(OURS.index),
          amount,
          address: WITHDRAWAL_ADDRESS,
        },
      ],
    });
    const chain = () =>
      paymentsChain({
        blocks: {
          24: paying("1000000000"),
          25: paying("2000000000"),
          40: paying("4000000000"),
          41: paying("8000000000"),
        },
      });
    const slot25 = FIRST_SECOND + 3600;
    const slot40 = FIRST_SECOND + 16 * 3600;
    const ends = await paymentsFrom(chain(), { first: slot25, last: slot40 });
    assert.deepEqual(ends.result.consensus, {
      [WITHDRAWAL_ADDRESS_EIP55]: "6",
    });
    const inside = await paymentsFrom(chain(), {
      first: slot25 + 1,
      last: slot40 - 1,
    });
    assert.deepEqual(inside.result.consensus, {});
  });

  it("refuses a first or last second that is not a whole number of seconds, a date among them, before it asks anything", async () => {
    for (const period of [
      { first: "2026-01-01" },
      { last: FIRST_SECOND + 0.5 },
      { last: Number.NaN },
    ]) {
      const standIn = await startStandInPulseChain(paymentsChain());
      try {
        await assert.rejects(
          getValidatorPayments(
            [String(OURS.index)],
            period.first ?? FIRST_SECOND,
            period.last ?? LAST_SECOND,
            paymentsConfig(standIn),
          ),
          /The period's first and last seconds must each be a whole number of seconds since 1970\./,
        );
        assert.deepEqual(standIn.asked, []);
      } finally {
        await standIn.close();
      }
    }
  });

  it("refuses a period that holds no slot: one that starts after it ends, ends before the chain's first slot, or lies between two slots", async () => {
    const genesis = FIRST_SECOND - 24 * 3600;
    for (const period of [
      { first: LAST_SECOND, last: FIRST_SECOND },
      { first: genesis - 7200, last: genesis - 1 },
      { first: FIRST_SECOND + 1, last: FIRST_SECOND + 3599 },
    ]) {
      await assert.rejects(
        paymentsFrom(paymentsChain(), period),
        /No slot lies in the period: it ends before the chain's first slot, lies between two slots, or starts after it ends\./,
      );
    }
  });

  it("counts a period that starts before genesis from genesis's block, final from the start, asking for no state before it", async () => {
    const genesis = FIRST_SECOND - DAY;
    const { result, asked } = await paymentsFrom(
      paymentsChain({
        blocks: {
          0: withdrawalTo(OURS, 1),
          3: withdrawalTo(OURS, 2),
          6: withdrawalTo(OURS, 4),
        },
      }),
      { first: genesis - 2 * HOUR, last: genesis + 5 * HOUR },
    );
    assert.deepEqual(result.consensus, { [WITHDRAWAL_ADDRESS_EIP55]: "3" });
    assert.deepEqual(result.blocksCounted, {
      firstSlot: 0,
      lastSlot: 5,
      firstSlotTime: "2025-12-31T00:00:00Z",
      lastSlotTime: "2025-12-31T05:00:00Z",
    });
    assert.deepEqual(
      asked.filter((path) => path.endsWith("/finality_checkpoints")),
      ["/beacon-api/eth/v1/beacon/states/5/finality_checkpoints"],
    );
    assert.deepEqual(slotsAsked(asked), range(0, 5));
  });

  it("counts each block in the period in which it was finalized: those made in the hours before it and finalized in it, and not those of its last hours, finalized after it, which the next day counts", async (t) => {
    // Finality two slots behind: the states of the day, slots 24 to 47,
    // finalize the blocks of slots 22 to 45
    const log = t.mock.method(console, "log", () => {});
    const chain = () =>
      paymentsChain({
        finalityLag: 2,
        blocks: {
          21: withdrawalTo(OURS, 1),
          22: withdrawalTo(OURS, 2),
          45: withdrawalTo(OURS, 4),
          46: withdrawalTo(OURS, 8),
        },
      });
    const day = await paymentsFrom(chain());
    assert.deepEqual(day.result.consensus, { [WITHDRAWAL_ADDRESS_EIP55]: "6" });
    assert.deepEqual(slotsAsked(day.asked), range(22, 45));
    assert.equal(day.result.periodOver, true);
    assert.deepEqual(day.result.blocksCounted, {
      firstSlot: 22,
      lastSlot: 45,
      firstSlotTime: "2025-12-31T22:00:00Z",
      lastSlotTime: "2026-01-01T21:00:00Z",
    });
    assert.ok(
      log.mock.calls.some(
        (call) =>
          call.arguments[0] ===
          "The period's blocks are those finalized in it: slots 22 through 45, made from 2025-12-31 22:00:00 through 2026-01-01 21:00:00 UTC.",
      ),
    );
    const nextDay = await paymentsFrom(chain(), {
      first: FIRST_SECOND + DAY,
      last: LAST_SECOND + DAY,
    });
    assert.deepEqual(nextDay.result.consensus, {
      [WITHDRAWAL_ADDRESS_EIP55]: "8",
    });
  });

  it("gives, in its result, the range of slots it counted, from the first to the last, even when either slot holds no block", async (t) => {
    // No block in slots 24 and 47, the range's ends, which the stand-in
    // answers 404 for; the payment of slot 46 is the last counted
    t.mock.method(console, "log", () => {});
    const { result, asked } = await paymentsFrom(
      paymentsChain({
        blocks: { 24: undefined, 46: withdrawalTo(OURS, 1), 47: undefined },
      }),
    );
    assert.deepEqual(result.blocksCounted, DAY_COUNTED);
    assert.deepEqual(result.consensus, { [WITHDRAWAL_ADDRESS_EIP55]: "1" });
    assert.deepEqual(slotsAsked(asked), range(24, 47));
  });

  it("counts a period not yet over only to the blocks finalized so far, asking for no slot after them, and says so before the scan, just above the totals and in its result, with the last slot counted and its time", async (t) => {
    const log = t.mock.method(console, "log", () => {});
    const { result, asked } = await paymentsFrom(
      paymentsChain({
        headSlot: 30,
        blocks: { 25: withdrawalTo(OURS, 1), 35: withdrawalTo(OURS, 2) },
      }),
    );
    assert.deepEqual(result.consensus, { [WITHDRAWAL_ADDRESS_EIP55]: "1" });
    assert.deepEqual(slotsAsked(asked), range(24, 30));
    assert.equal(result.periodOver, false);
    assert.deepEqual(result.blocksCounted, {
      firstSlot: 24,
      lastSlot: 30,
      firstSlotTime: "2026-01-01T00:00:00Z",
      lastSlotTime: "2026-01-01T06:00:00Z",
    });
    const lines = log.mock.calls.map((call) => call.arguments[0]);
    const notOver = lines.indexOf(
      "The period is not over: the chain's newest block is in slot 30, at 2026-01-01 06:00:00 UTC, so only the blocks finalized so far are counted.",
    );
    const scan = lines.indexOf("Starting scan of 7 slots...");
    const above = lines.indexOf(
      "These totals count only the blocks finalized so far: the period is not over.",
    );
    const totals = lines.indexOf(
      "Consensus Layer Payments by Withdrawal Address (PLS):",
    );
    assert.ok(
      notOver !== -1 && notOver < scan && scan < above && above === totals - 1,
    );
  });

  it("refuses a period that has not begun on the chain, before it asks for a state's finality or a validator", async () => {
    const standIn = await startStandInPulseChain(
      paymentsChain({ headSlot: 20 }),
    );
    try {
      await assert.rejects(
        getValidatorPayments(
          [String(OURS.index)],
          FIRST_SECOND,
          LAST_SECOND,
          paymentsConfig(standIn),
        ),
        {
          message:
            "The period has not begun on the chain: it starts after the chain's newest block, in slot 20, at 2025-12-31 20:00:00 UTC.",
        },
      );
      assert.deepEqual(standIn.asked, [
        "/beacon-api/eth/v1/beacon/genesis",
        "/beacon-api/eth/v1/beacon/headers/head",
      ]);
    } finally {
      await standIn.close();
    }
  });

  it("counts nothing, asking for no slot, and says so, when no block was finalized in the period", async (t) => {
    // Epochs of 32 slots, each state having finalized its own epoch, so a
    // block is final from the first slot of the next epoch, or at once at
    // an epoch's first slot: from 09:00 to 16:59:59, slots 33 to 40, every
    // state has finalized epoch 1, whose first slot, 32, the state before
    // the period, at slot 32, had finalized already
    const log = t.mock.method(console, "log", () => {});
    const standIn = await startStandInPulseChain(
      paymentsChain({
        slotsPerEpoch: 32,
        blocks: { 35: withdrawalTo(OURS, 1) },
      }),
    );
    try {
      const result = await getValidatorPayments(
        [String(OURS.index)],
        FIRST_SECOND + 9 * HOUR,
        FIRST_SECOND + 17 * HOUR - 1,
        { ...paymentsConfig(standIn), slots_per_epoch: 32 },
      );
      assert.deepEqual(result, {
        periodOver: true,
        blocksCounted: null,
        consensus: {},
        execution: {},
      });
      assert.deepEqual(slotsAsked(standIn.asked), []);
      assert.ok(
        log.mock.calls.some(
          (call) =>
            call.arguments[0] === "No block was finalized in the period.",
        ),
      );
    } finally {
      await standIn.close();
    }
  });

  it("counts nothing, asking for no slot, and says so, in its lines and its result, when the period is not over and no block was finalized in it so far", async (t) => {
    // Epochs of 32 slots, each state having finalized its own epoch: from
    // 09:00, slot 33, the state before the period, at slot 32, had
    // finalized epoch 1 already, and the newest block's, at slot 40, has
    // finalized no later one
    const log = t.mock.method(console, "log", () => {});
    const standIn = await startStandInPulseChain(
      paymentsChain({
        slotsPerEpoch: 32,
        headSlot: 40,
        blocks: { 35: withdrawalTo(OURS, 1) },
      }),
    );
    try {
      const result = await getValidatorPayments(
        [String(OURS.index)],
        FIRST_SECOND + 9 * HOUR,
        LAST_SECOND,
        { ...paymentsConfig(standIn), slots_per_epoch: 32 },
      );
      assert.deepEqual(result, {
        periodOver: false,
        blocksCounted: null,
        consensus: {},
        execution: {},
      });
      assert.deepEqual(slotsAsked(standIn.asked), []);
      const lines = log.mock.calls.map((call) => call.arguments[0]);
      assert.ok(
        lines.includes("No block was finalized in the period so far."),
        lines.join("\n"),
      );
      assert.ok(
        lines.includes(
          "These totals count only the blocks finalized so far: the period is not over.",
        ),
      );
    } finally {
      await standIn.close();
    }
  });

  it("fails, rather than counting blocks it cannot know were finalized in the period, when the beacon node cannot give a state's finality after every attempt", async () => {
    const standIn = await startStandInPulseChain(
      paymentsChain({
        failures: {
          "/beacon-api/eth/v1/beacon/states/23/finality_checkpoints": Infinity,
        },
      }),
    );
    try {
      await assert.rejects(
        getValidatorPayments(
          [String(OURS.index)],
          FIRST_SECOND,
          LAST_SECOND,
          paymentsConfig(standIn),
        ),
        /could not be obtained after 5 attempts for fetching the finality of the state at slot 23\./,
      );
      assert.equal(
        standIn.asked.filter((p) =>
          p.endsWith("/states/23/finality_checkpoints"),
        ).length,
        5,
      );
    } finally {
      await standIn.close();
    }
  });

  it("fails at once, after one request, when the beacon node does not keep a past state the period needs, rather than counting without it", async () => {
    const standIn = await startStandInPulseChain(
      paymentsChain({ statesNotKept: [23] }),
    );
    try {
      await assert.rejects(
        getValidatorPayments(
          [String(OURS.index)],
          FIRST_SECOND,
          LAST_SECOND,
          paymentsConfig(standIn),
        ),
        {
          message:
            "Failed to fetch the finality of the state at slot 23: HTTP 404",
        },
      );
      assert.deepEqual(standIn.asked, [
        "/beacon-api/eth/v1/beacon/genesis",
        "/beacon-api/eth/v1/beacon/headers/head",
        "/beacon-api/eth/v1/beacon/states/23/finality_checkpoints",
      ]);
    } finally {
      await standIn.close();
    }
  });
});
