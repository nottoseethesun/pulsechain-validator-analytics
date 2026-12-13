/**
 * Tests that hold the README's banner to itself and to the page its link
 * opens: the caption beneath the image is the image's alt text, and the
 * link beneath the caption opens the repo's site on GitHub Pages, where
 * the caption's Sindarin is read aloud. `test/pages-site.test.js` holds
 * that site to the caption.
 * @module test/readme-banner-caption.test
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { bannerOf } from "../lib/pages-site.js";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/** The address GitHub Pages serves this repo's site at. */
const PAGES_SITE =
  "https://nottoseethesun.github.io/pulsechain-validator-analytics/";

/**
 * The banner of this repo's README.
 *
 * @returns {ReturnType<typeof bannerOf>} The banner, as the site's builder
 *   reads it
 */
function banner() {
  return bannerOf(fs.readFileSync(path.join(REPO_TOP, "README.md"), "utf8"));
}

describe("the README banner's caption", () => {
  it("is the image's alt text, word for word, in two paragraphs", () => {
    const { alt, english, sindarinLead, sindarin } = banner();
    assert.equal(`${english} ${sindarinLead} ${sindarin}`, alt);
  });

  it("is followed by a link that opens the repo's site on GitHub Pages, where its Sindarin is read aloud", () => {
    const { linkWords, linkAddress } = banner();
    assert.match(linkWords, /^Listen to the caption in Sindarin, /);
    assert.equal(linkAddress, PAGES_SITE);
  });
});
