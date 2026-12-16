/**
 * @fileoverview Client module for the PulseChain validator payments calculator.
 *
 * This script acts as a command-line client for the getValidatorPayments function.
 * It parses user input from command-line arguments, with commander, reads the settings, the shipped
 * defaults with the user's config.json laid over them, in this tool's folder in the folder of the user's
 * own files (`../lib/own-folder.js`), reads --start and --end in
 * their time zone and turns each into seconds since 1970-01-01 00:00:00 UTC, the period's first and
 * last seconds (`./local-time.js`), prints the period, and calls the function with the validators,
 * those two seconds and the settings.
 *
 * Installation:
 * - Node.js 24 or later. `npm install --global pulsechain-validator-analytics` gives the command; in a clone
 *   of the repo, `npm ci` installs the dependencies (commander, for the command line, and crypto-price-fetchers).
 * - Run as the command the package gives, from any folder, or via the repo's
 *   bin/end-user/get-validator-payments.js:
 *   get-validator-payments --ids=<public-key>,12345 --start="2026-01-01 00:00:00" --end="2026-12-31 23:59:59"
 *
 * Usage:
 * - --ids: Comma-separated list of validator IDs (public keys, 0x and 96 hex digits, or indices like '12345') (required).
 * - --start: The first moment counted, a date and a time on the 24-hour clock, "YYYY-MM-DD HH:MM:SS", in
 *   quotes, since it holds a space (required).
 * - --end: The last moment counted, written the same way (required). A period counts both its ends, to the
 *   second, so "2026-01-01 00:00:00" to "2026-12-31 23:59:59" counts the whole of 2026.
 * - --tz: The time zone --start and --end are read in, named in full, such as America/New_York, or UTC:
 *   when not given, timezone in the settings, or, when that is null, as shipped, this computer's. Each
 *   moment gets the offset from UTC its zone had then, daylight saving time included; a time the zone's
 *   clocks skip, or show twice, as they move, is refused (`./local-time.js`).
 * - --help: Lists the options, examples of its common uses and the exit codes.
 *
 * Before it counts, it prints the period, in its zone and in UTC. See the file header documentation for
 * file `./fetch-validator-payments.js` for more detail.
 */

import { fileURLToPath } from "node:url";
import { Command, InvalidArgumentError } from "commander";
import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import {
  VALIDATOR_IDS_DESCRIPTION,
  validatorIdsParser,
} from "../lib/validator-ids.js";
import { settingsFolder } from "crypto-price-fetchers/lib/home-folders";
import { leftInCloneProblem } from "crypto-price-fetchers/util/migration/files-left-in-clone";
import { ownFolder, ownSettingsFile } from "../lib/own-folder.js";
import {
  getValidatorPayments,
  readConfig,
} from "./fetch-validator-payments.js";
import {
  computerTimeZone,
  momentsAt,
  timeZoneNamed,
  wallClockSeconds,
} from "./local-time.js";

/** The clone's top folder, or the installed package's, one above this one. */
const PROJECT_TOP = fileURLToPath(new URL("..", import.meta.url));

/** The file of a user's that a clone kept for the calculator, by its path from the clone's top folder. */
const LEFT_IN_CLONE = Object.freeze(["get-validator-payments/config.json"]);

/**
 * What the help says after the options.
 *
 * @param {string} ownFile - The user's config.json (`ownSettingsFile`)
 * @returns {string} The text
 */
function helpAfter(ownFile) {
  return `
The period counted runs from --start to --end, both counted, to the
second, so "2026-01-01 00:00:00" to "2026-12-31 23:59:59" counts the whole
of 2026. Each is a date and a time on the 24-hour clock, in quotes, since
it holds a space, read in the time zone --tz names, or else in timezone in
the settings, or, when that is null, as shipped, in this computer's. Each
gets the offset from UTC its zone had then, daylight saving time
included; a time the zone's clocks skip, or show twice, as they move, is
refused. Before it counts, the run prints the period, in its zone and in
UTC. A block counts in the period in which it was finalized, so one made
in a period's last minutes, and finalized after it, counts in the next. A
period not yet over is counted only to the blocks finalized so far, and
the run says so; one that has not begun on the chain is refused. The JSON
printed last gives periodOver, false for a period not yet over;
blocksCounted, the first and last slots of the range whose blocks were
counted, either of which may hold no block, with their times in UTC, or
null when none was; and the totals, in PLS, as exact decimal text. The
settings are the shipped defaults, config-example.json in the tool's
folder, with your config.json laid over them, read from
  ${ownFile}
whichever folder the command runs in. That file is in ~/.config, or in the
folder XDG_CONFIG_HOME names, so an update of the package leaves it as it
is. In a clone of the repo, run node bin/end-user/get-validator-payments.js
from its top folder in place of get-validator-payments. See the file
header of fetch-validator-payments.js for details.

Examples:
  What two validators were paid in the tax year 2026, where it is the calendar year, by address, in this computer's time zone, as the settings ship:
    $ get-validator-payments --ids 12345,12346 --start "2026-01-01 00:00:00" --end "2026-12-31 23:59:59"
  The same year in New York's time, wherever the computer is:
    $ get-validator-payments --ids 12345,12346 --start "2026-01-01 00:00:00" --end "2026-12-31 23:59:59" --tz America/New_York
  The United Kingdom's tax year 2026-27, from 6 April 2026 through 5 April 2027, in London's time:
    $ get-validator-payments --ids 12345,12346 --start "2026-04-06 00:00:00" --end "2027-04-05 23:59:59" --tz Europe/London
  What one validator was paid on one day, in UTC:
    $ get-validator-payments --ids 12345 --start "2026-11-20 00:00:00" --end "2026-11-20 23:59:59" --tz UTC

Exit codes:
  0  the totals were printed, as JSON, last
  1  a mistake in the arguments, a run that failed, or the program
     reading the output stopped reading before the totals reached it`;
}

/**
 * Checks a date and time, as commander parses it.
 *
 * @param {string} value - The date and time typed
 * @returns {string} The date and time
 * @throws {InvalidArgumentError} When it is no date and time of the calendar written "YYYY-MM-DD HH:MM:SS"
 */
function dateTime(value) {
  if (wallClockSeconds(value) === null)
    throw new InvalidArgumentError(
      'Not a date and time of the calendar written "YYYY-MM-DD HH:MM:SS" on the 24-hour clock, such as "2026-12-31 23:59:59", in quotes, since it holds a space.',
    );
  return value;
}

/**
 * Checks a time zone, as commander parses it.
 *
 * @param {string} value - The time zone typed
 * @returns {string} The zone, as Node's time zone database names it
 * @throws {InvalidArgumentError} When it is no time zone named in full
 */
function timeZone(value) {
  const zone = timeZoneNamed(value);
  if (zone === null)
    throw new InvalidArgumentError(
      "Not a time zone named in full, such as America/New_York or Europe/London, or UTC. An abbreviation, such as EST, is refused, since it can name a zone that keeps no daylight saving time, or several zones.",
    );
  return zone;
}

/**
 * Reads a moment of the period in its zone, refusing a time the zone's
 * clocks skip or show twice, with commander's error, which names the
 * option and ends the run.
 *
 * @param {import('commander').Command} command - The command, parsed
 * @param {string} flags - The option, as its help names it
 * @param {string} text - The date and time typed
 * @param {string} zone - The zone
 * @returns {number} The moment, in seconds since 1970
 */
function momentOf(command, flags, text, zone) {
  const moments = momentsAt(wallClockSeconds(text), zone);
  if (moments.length === 0)
    command.error(
      `error: option '${flags}' argument '${text}' is invalid. It is a time ${zone}'s clocks skip, as they go forward; give one they show.`,
    );
  if (moments.length === 2)
    command.error(
      `error: option '${flags}' argument '${text}' is invalid. It is a time ${zone}'s clocks show twice, as they go back; give one they show once, or the moment in UTC, with --tz UTC.`,
    );
  return moments[0];
}

/**
 * The time zone --start and --end are read in: --tz's, or else timezone
 * in the settings, or, when that is null, this computer's.
 *
 * @param {string|undefined} tz - --tz, as its parser gives it, or undefined when it is not typed
 * @param {Object} config - The settings, as readConfig gives them
 * @returns {string|undefined} The zone, as Node's time zone database names it, or undefined when it is this computer's and Node cannot read it
 */
function zoneOf(tz, config) {
  if (tz !== undefined) return tz;
  if (config.timezone !== null) return timeZoneNamed(config.timezone);
  return computerTimeZone();
}

/**
 * Reads the period counted, once every option is parsed and the settings
 * are read, since --start and --end are read in a zone that --tz, typed
 * after them or not at all, or timezone in the settings may name. A
 * refusal names its option and ends the run, before anything is asked.
 *
 * @param {import('commander').Command} command - The command, parsed
 * @param {{start: string, end: string, zone: (string|undefined)}} typed - --start and --end, as typed, and the zone they are read in, as `zoneOf` gives it
 * @returns {{first: number, last: number, zone: string}} The period's first and last moments, both counted, in seconds since 1970, and its zone
 */
function periodOf(command, { start, end, zone }) {
  if (zone === undefined)
    command.error(
      `error: this computer's time zone cannot be read; name one with --tz, such as --tz America/New_York, or with timezone in ${ownSettingsFile("get-validator-payments", settingsFolder)}.`,
    );
  const first = momentOf(command, "--start <date-time>", start, zone);
  const last = momentOf(command, "--end <date-time>", end, zone);
  if (first > last)
    command.error(
      `error: option '--start <date-time>' argument '${start}' is invalid. It must not come after --end's, ${end}.`,
    );
  return { first, last, zone };
}

/**
 * Writes a moment as a clock on UTC shows it.
 *
 * @param {number} moment - The moment, in seconds since 1970
 * @returns {string} The moment, written "YYYY-MM-DD HH:MM:SS"
 */
function utcText(moment) {
  return new Date(moment * 1000).toISOString().slice(0, 19).replace("T", " ");
}

/**
 * What --tz takes, for the help, with this computer's time zone, read as
 * the command is built, when Node can read it.
 *
 * @returns {string} The words
 */
function zoneDescription() {
  const computer = computerTimeZone();
  const now = computer === undefined ? "" : `, now ${computer}`;
  return `the time zone of --start and --end, named in full, such as America/New_York, or UTC; when not given, timezone in the settings, or, when that is null, this computer's${now}`;
}

/**
 * Builds the command line.
 *
 * @returns {import('commander').Command} The command, without its action
 */
function buildCommand() {
  return new Command("get-validator-payments")
    .description(
      "Works out the PLS paid to PulseChain validators over a period of time, by address: their consensus layer withdrawals, less the stake a full exit returns, and the tips of the blocks they proposed on the execution layer.",
    )
    .requiredOption(
      "--ids <ids>",
      VALIDATOR_IDS_DESCRIPTION,
      validatorIdsParser(InvalidArgumentError),
    )
    .requiredOption(
      "--start <date-time>",
      'the first moment counted, "YYYY-MM-DD HH:MM:SS" on the 24-hour clock, in quotes (required)',
      dateTime,
    )
    .requiredOption(
      "--end <date-time>",
      'the last moment counted, "YYYY-MM-DD HH:MM:SS" on the 24-hour clock, in quotes (required)',
      dateTime,
    )
    .option("--tz <zone>", zoneDescription(), timeZone)
    .addHelpText(
      "after",
      helpAfter(ownSettingsFile("get-validator-payments", settingsFolder)),
    );
}

endQuietlyWhenOutputCloses();
await buildCommand()
  .action(async ({ ids, start, end, tz }, command) => {
    // endQuietlyWhenOutputCloses ends a run whose output's reader stops
    // reading, as head does, with the exit code set so far: 1 until the
    // totals have reached the reader
    process.exitCode = 1;
    try {
      const left = leftInCloneProblem(
        PROJECT_TOP,
        LEFT_IN_CLONE,
        ownFolder(settingsFolder),
      );
      if (left !== null) throw new Error(left);
      const config = readConfig();
      const period = periodOf(command, {
        start,
        end,
        zone: zoneOf(tz, config),
      });
      console.log(
        `Counting from ${start} through ${end}, ${period.zone} time, which is ${utcText(period.first)} through ${utcText(period.last)} UTC.`,
      );
      const result = await getValidatorPayments(
        ids,
        period.first,
        period.last,
        config,
      );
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
