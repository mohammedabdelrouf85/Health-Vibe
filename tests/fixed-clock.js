/**
 * Health Vibe AI - Test clock
 *
 * Tests that book appointments on written-out dates need "now" to be before
 * those dates, or they start failing once the day passes. Requiring this file
 * first moves the clock to 2026-10-12 09:00 UTC; time then runs normally.
 */

'use strict';

const RealDate = Date;
const START = RealDate.UTC(2026, 9, 12, 9, 0, 0);
const offset = START - RealDate.now();

class TestDate extends RealDate {
  constructor(...args) {
    if (args.length === 0) super(RealDate.now() + offset);
    else super(...args);
  }

  static now() {
    return RealDate.now() + offset;
  }
}

global.Date = TestDate;

module.exports = { START };
