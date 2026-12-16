/**
 * Reads a moment written as a clock in a time zone shows it, such as
 * "2026-01-01 00:00:00" in America/New_York, as the payments calculator's
 * command line takes the first and last moments of the period it counts.
 * @module get-validator-payments/local-time
 *
 * What: `wallClockSeconds` reads a date and a time on the 24-hour clock,
 * written "YYYY-MM-DD HH:MM:SS"; `timeZoneNamed` reads a time zone named
 * in full; `computerTimeZone` gives this computer's time zone; and
 * `momentsAt` gives the moments at which a zone's clocks show a date and
 * time. A moment is a count of seconds since 1970-01-01 00:00:00 UTC.
 *
 * How: a zone's offset from UTC changes during the year, as for daylight
 * saving time, so the moments a date and time can be are worked out from
 * the offsets the zone has a day before it and a day after, which Node's
 * time zone database, its copy of the tz database, gives
 * (`Intl.DateTimeFormat`): the offsets on either side of a change of its
 * clocks near that time, so the moment's own offset is one of them unless
 * the zone changes its clocks twice within two days. Each moment at which
 * the zone's clocks show that date and time is kept: one, in most
 * cases; none for a time the clocks skip, as they go forward; and two for
 * one they show twice, as they go back. A time zone is taken named in
 * full, as the tz database names it, such as America/New_York, in any
 * letter case, or UTC: an abbreviation is refused, since Node reads EST
 * as Panama's time, which keeps no daylight saving time, and CST can mean
 * the time of the US's middle, of China or of Cuba.
 *
 * Every function asks Node only when it is called: this computer's time
 * zone is read anew each time, from the system or from the environment
 * variable TZ.
 */

import { dayStartSeconds } from "crypto-price-fetchers/lib/calendar-day";

/** A day, in seconds: the offsets a zone has this far before and after a time are those either side of any change of its clocks near that time. */
const DAY_SECONDS = 86400;

/**
 * Reads a date and a time on the 24-hour clock, written
 * "YYYY-MM-DD HH:MM:SS", its day checked by crypto-price-fetchers'
 * `dayStartSeconds`, which refuses a day the calendar does not have.
 *
 * @param {string} text - The date and time, such as "2026-12-31 23:59:59"
 * @returns {?number} The moment a clock on UTC shows it, in seconds since 1970, or null when the text is no date and time of the calendar written that way
 */
export function wallClockSeconds(text) {
  const parts =
    /^(\d{4}-\d{2}-\d{2}) ([01]\d|2[0-3]):([0-5]\d):([0-5]\d)$/.exec(text);
  if (parts === null) return null;
  const day = dayStartSeconds(parts[1]);
  if (day === null) return null;
  return (
    day + Number(parts[2]) * 3600 + Number(parts[3]) * 60 + Number(parts[4])
  );
}

/**
 * The zone Node's time zone database reads a name as.
 *
 * @param {string} name - The name
 * @returns {string|undefined} The zone, as Node's time zone database names it, or undefined when it reads none by that name
 */
function zoneNodeReads(name) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      timeZone: name,
    }).resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

/**
 * Reads a time zone named in full, as the tz database names it, such as
 * America/New_York, in any letter case, or UTC. A name with a slash that
 * Node's time zone database reads as a zone it lists is taken, such as
 * US/Eastern, an older name of America/New_York; an abbreviation, such as
 * EST, or an offset, such as +05:00, is not.
 *
 * @param {string} name - The name
 * @returns {?string} The zone, as Node's time zone database names it, or null when the name is no time zone named in full
 */
export function timeZoneNamed(name) {
  const zone = zoneNodeReads(name);
  if (zone === undefined) return null;
  const inFull = name.includes("/") || name.toUpperCase() === "UTC";
  const listed =
    zone === "UTC" || Intl.supportedValuesOf("timeZone").includes(zone);
  return inFull && listed ? zone : null;
}

/**
 * This computer's time zone, as Node reads it: from the environment
 * variable TZ when that is set, or else from the system. For a TZ that
 * names no zone Node gives none, and for a TZ set empty, Etc/Unknown, a
 * name its own time zone database refuses; either way the computer's
 * zone cannot be read.
 *
 * @returns {string|undefined} The zone, as Node's time zone database names it, or undefined when Node gives none that its time zone database reads
 */
export function computerTimeZone() {
  const zone = new Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone === undefined ? undefined : zoneNodeReads(zone);
}

/**
 * A zone's offset from UTC at a moment, to the second, as Node's time zone
 * database writes it: "GMT" or "GMT+00:00" for none, "GMT-05:00", or, for
 * the local mean time of a place before its zone was set, "GMT-04:56:02".
 *
 * @param {number} moment - The moment, in seconds since 1970
 * @param {string} zone - The zone, as Node's time zone database names it
 * @returns {number} The offset, in seconds, below 0 west of Greenwich
 */
function offsetSeconds(moment, zone) {
  const written = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    timeZoneName: "longOffset",
  })
    .formatToParts(moment * 1000)
    .find((part) => part.type === "timeZoneName").value;
  const offset = written.slice("GMT".length);
  if (offset === "") return 0;
  const [hours, minutes, seconds = "0"] = offset.slice(1).split(":");
  const size = Number(hours) * 3600 + Number(minutes) * 60 + Number(seconds);
  return offset.startsWith("-") ? -size : size;
}

/**
 * The moments at which a zone's clocks show a date and time.
 *
 * @param {number} wallClock - The date and time, as `wallClockSeconds` gives it
 * @param {string} zone - The zone, as Node's time zone database names it
 * @returns {number[]} The moments, in seconds since 1970, earliest first: one; none for a time the zone's clocks skip, as they go forward; or two for one they show twice, as they go back
 */
export function momentsAt(wallClock, zone) {
  const offsets = new Set([
    offsetSeconds(wallClock - DAY_SECONDS, zone),
    offsetSeconds(wallClock + DAY_SECONDS, zone),
  ]);
  return [...offsets]
    .map((offset) => wallClock - offset)
    .filter((moment) => moment + offsetSeconds(moment, zone) === wallClock)
    .sort((a, b) => a - b);
}
