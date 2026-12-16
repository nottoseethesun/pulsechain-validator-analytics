/**
 * Tests of how the payments calculator's command line reads a moment
 * written as a clock in a time zone shows it
 * (`get-validator-payments/local-time.js`): a date and a time on the
 * 24-hour clock, a time zone named in full, this computer's time zone, and
 * the moments at which a zone's clocks show a date and time, daylight
 * saving time's changes among them.
 * @module test/local-time.test
 *
 * New York's clocks went forward at 2026-03-08 02:00:00 and back at
 * 2026-11-01 02:00:00, as the tz database gives them, so 02:30:00 on the
 * first day is a time they skip and 01:30:00 on the second one they show
 * twice.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  computerTimeZone,
  momentsAt,
  timeZoneNamed,
  wallClockSeconds,
} from "../get-validator-payments/local-time.js";

/**
 * A moment, as a clock on UTC shows it, in seconds since 1970.
 *
 * @param {...number} parts - The year, month from 1, day, hour, minute and second
 * @returns {number} The moment
 */
function utc(year, month, day, hour = 0, minute = 0, second = 0) {
  return Date.UTC(year, month - 1, day, hour, minute, second) / 1000;
}

/**
 * The moments at which a zone's clocks show a date and time, as written.
 *
 * @param {string} text - The date and time, "YYYY-MM-DD HH:MM:SS"
 * @param {string} zone - The zone
 * @returns {number[]} The moments
 */
function momentsOf(text, zone) {
  return momentsAt(wallClockSeconds(text), zone);
}

describe("wallClockSeconds", () => {
  it("reads a date and a time on the 24-hour clock, written YYYY-MM-DD HH:MM:SS, as a clock on UTC shows them", () => {
    assert.equal(wallClockSeconds("2026-01-01 00:00:00"), utc(2026, 1, 1));
    assert.equal(
      wallClockSeconds("2026-12-31 23:59:59"),
      utc(2026, 12, 31, 23, 59, 59),
    );
    assert.equal(
      wallClockSeconds("2028-02-29 12:30:45"),
      utc(2028, 2, 29, 12, 30, 45),
    );
  });

  it("refuses a date without its time, a time past 23:59:59, a day the calendar does not have, and any other way of writing them", () => {
    for (const text of [
      "2026-01-01",
      "2026-01-01T00:00:00",
      "2026-01-01 00:00",
      "2026-01-01 0:00:00",
      "2026-01-01  00:00:00",
      " 2026-01-01 00:00:00",
      "2026-1-1 00:00:00",
      "2026-01-01 24:00:00",
      "2026-01-01 23:60:00",
      "2026-01-01 23:59:60",
      "2026-02-30 12:00:00",
      "2026-12-31 11:59:59 PM",
    ]) {
      assert.equal(wallClockSeconds(text), null, text);
    }
  });
});

describe("timeZoneNamed", () => {
  it("takes a zone named in full, in any letter case, an older name of one among them, and UTC, giving the name Node's time zone database gives", () => {
    for (const [name, zone] of [
      ["America/New_York", "America/New_York"],
      ["america/new_york", "America/New_York"],
      ["US/Eastern", "America/New_York"],
      ["Europe/London", "Europe/London"],
      ["UTC", "UTC"],
      ["utc", "UTC"],
      ["Etc/UTC", "UTC"],
    ]) {
      assert.equal(timeZoneNamed(name), zone, name);
    }
    assert.notEqual(timeZoneNamed("Asia/Kolkata"), null);
  });

  it("refuses an abbreviation, such as EST, which Node reads as Panama's time, an offset, and a name that is no zone", () => {
    for (const name of [
      "EST",
      "CST",
      "GMT",
      "EST5EDT",
      "+05:00",
      "Etc/GMT+5",
      "Mars/Olympus_Mons",
      "",
    ]) {
      assert.equal(timeZoneNamed(name), null, name);
    }
  });
});

describe("computerTimeZone", () => {
  it("gives this computer's time zone as Node reads it, from TZ when that is set, and undefined when Node cannot read it: from a TZ that names no zone, or one set empty, for which Node gives Etc/Unknown, a name it refuses", () => {
    const set = Object.hasOwn(process.env, "TZ");
    const before = process.env.TZ;
    try {
      process.env.TZ = "Asia/Tokyo";
      assert.equal(computerTimeZone(), "Asia/Tokyo");
      process.env.TZ = "Mars/Olympus_Mons";
      assert.equal(computerTimeZone(), undefined);
      process.env.TZ = "";
      assert.equal(computerTimeZone(), undefined);
      process.env.TZ = "Etc/Unknown";
      assert.equal(computerTimeZone(), undefined);
    } finally {
      if (set) process.env.TZ = before;
      else delete process.env.TZ;
    }
  });
});

describe("momentsAt", () => {
  it("gives the moment of a date and time in a zone, with the offset from UTC the zone had then", () => {
    for (const [text, zone, moment] of [
      ["2026-01-01 00:00:00", "America/New_York", utc(2026, 1, 1, 5)],
      ["2026-07-01 00:00:00", "America/New_York", utc(2026, 7, 1, 4)],
      ["2026-12-31 23:59:59", "America/New_York", utc(2027, 1, 1, 4, 59, 59)],
      ["2026-01-01 00:00:00", "Asia/Kolkata", utc(2025, 12, 31, 18, 30)],
      ["2026-01-01 00:00:00", "Asia/Tokyo", utc(2025, 12, 31, 15)],
      ["2026-07-01 12:00:00", "Europe/London", utc(2026, 7, 1, 11)],
      ["2026-12-31 23:59:59", "UTC", utc(2026, 12, 31, 23, 59, 59)],
    ]) {
      assert.deepEqual(momentsOf(text, zone), [moment], `${text} ${zone}`);
    }
  });

  it("gives an offset to the second, as Monrovia's of 44 minutes and 30 seconds behind UTC until 1972", () => {
    assert.deepEqual(momentsOf("1971-06-01 00:00:00", "Africa/Monrovia"), [
      utc(1971, 6, 1, 0, 44, 30),
    ]);
  });

  it("gives no moment for a time the zone's clocks skip, as they go forward, and two, earliest first, for one they show twice, as they go back", () => {
    assert.deepEqual(momentsOf("2026-03-08 02:30:00", "America/New_York"), []);
    assert.deepEqual(momentsOf("2026-11-01 01:30:00", "America/New_York"), [
      utc(2026, 11, 1, 5, 30),
      utc(2026, 11, 1, 6, 30),
    ]);
    assert.deepEqual(momentsOf("2026-03-08 01:59:59", "America/New_York"), [
      utc(2026, 3, 8, 6, 59, 59),
    ]);
    assert.deepEqual(momentsOf("2026-03-08 03:00:00", "America/New_York"), [
      utc(2026, 3, 8, 7),
    ]);
  });
});
