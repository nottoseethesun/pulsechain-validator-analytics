/**
 * @fileoverview Client module for the PulseChain validator payments calculator.
 *
 * This script acts as a command-line client for the getValidatorPayments function.
 * It parses user input from command-line arguments, with commander, reads the settings, the shipped
 * defaults with config.json from the working directory laid over them, and calls the function with
 * the provided parameters.
 *
 * Installation:
 * - Run `npm ci` to install dependencies (commander, for the command line, and crypto-price-fetchers). Node.js 24 or later.
 * - Run via the repo's bin/end-user/get-validator-payments.js, from the folder that holds your own config.json, if
 *   you keep one, beside the shipped config-example.json, this one:
 *   node ../bin/end-user/get-validator-payments.js --ids=<public-key>,12345 --start=2025-01-01 --end=2025-11-04
 *
 * Usage:
 * - --ids: Comma-separated list of validator IDs (public keys, 0x and 96 hex digits, or indices like '12345') (required).
 * - --start: Start date in YYYY-MM-DD format (required, inclusive).
 * - --end: End date in YYYY-MM-DD format (required, exclusive).
 * - --help: Lists the options and the exit codes.
 *
 * See the file header documentation for file `./fetch-validator-payments.js` for more detail.
 */

import { Command, InvalidArgumentError } from "commander";
import { dayStartSeconds } from "crypto-price-fetchers/lib/calendar-day";
import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import {
  VALIDATOR_IDS_DESCRIPTION,
  validatorIdsParser,
} from "../lib/validator-ids.js";
import {
  getValidatorPayments,
  readConfig,
} from "./fetch-validator-payments.js";

/** What the help says after the options. */
const HELP_AFTER = `
The start date is counted; the end date is not, so --start must come
before --end. The totals are PLS, as exact decimal text. The settings are
the shipped defaults, config-example.json in get-validator-payments/,
with config.json, in the folder it runs in, laid over them, so the
examples run in get-validator-payments/, where your own config.json, if
you keep one, lies beside the shipped config-example.json. See the file
header of fetch-validator-payments.js for details.

Examples:
  What two validators were paid in October 2026, by address:
    $ node ../bin/end-user/get-validator-payments.js --ids 12345,12346 --start 2026-10-01 --end 2026-11-01
  What one validator was paid on one day:
    $ node ../bin/end-user/get-validator-payments.js --ids 12345 --start 2026-11-20 --end 2026-11-21
  The same day, through npm:
    $ npm start -- --ids 12345 --start 2026-11-20 --end 2026-11-21

Exit codes:
  0  the totals were printed, as JSON, last
  1  a mistake in the arguments, a run that failed, or the program
     reading the output stopped reading before the totals reached it`;

/**
 * Checks a date, as commander parses it.
 *
 * @param {string} value - The date typed
 * @returns {string} The date
 * @throws {InvalidArgumentError} When it is not a day in YYYY-MM-DD form
 */
function utcDate(value) {
  if (dayStartSeconds(value) === null)
    throw new InvalidArgumentError("Not a day in YYYY-MM-DD form.");
  return value;
}

/**
 * Builds the command line.
 *
 * @returns {import('commander').Command} The command, without its action
 */
function buildCommand() {
  return new Command("get-validator-payments")
    .description(
      "Works out the PLS paid to PulseChain validators over a date range, by address: their consensus layer withdrawals, less the stake a full exit returns, and their execution layer priority fees.",
    )
    .requiredOption(
      "--ids <ids>",
      VALIDATOR_IDS_DESCRIPTION,
      validatorIdsParser(InvalidArgumentError),
    )
    .requiredOption(
      "--start <date>",
      "the first day counted, YYYY-MM-DD, in UTC (required)",
      utcDate,
    )
    .requiredOption(
      "--end <date>",
      "the day the count stops before, YYYY-MM-DD, in UTC (required)",
      utcDate,
    )
    .addHelpText("after", HELP_AFTER)
    .hook("preAction", (command) => {
      const { start, end } = command.opts();
      if (dayStartSeconds(start) >= dayStartSeconds(end))
        command.error(
          `error: option '--start <date>' argument '${start}' is invalid. It must be a day before --end's, ${end}, since the end day is not counted.`,
        );
    });
}

endQuietlyWhenOutputCloses();
await buildCommand()
  .action(async ({ ids, start, end }) => {
    // endQuietlyWhenOutputCloses ends a run whose output's reader stops
    // reading, as head does, with the exit code set so far: 1 until the
    // totals have reached the reader
    process.exitCode = 1;
    try {
      const result = await getValidatorPayments(ids, start, end, readConfig());
      process.stdout.write(`${JSON.stringify(result, null, 2)}\n`, (error) => {
        if (!error) process.exitCode = 0;
      });
    } catch (error) {
      console.error(
        "Error running validator payments calculation:",
        error.message,
      );
      process.exitCode = 1;
    }
  })
  .parseAsync(process.argv);
