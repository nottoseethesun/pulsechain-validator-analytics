/**
 * Tests of the repo's site on GitHub Pages, the page that plays the
 * spoken reading of the README banner's caption in Sindarin: the reading
 * of the README's banner and the writing of a page's values, in
 * `lib/pages-site.js`; the site built from this repo, its page, its
 * player and its audio file; and the builder's command line,
 * `bin/build-pages-site.js`, run as its user runs it.
 * @module test/pages-site.test
 */

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  AUDIO_FILE,
  asHtmlText,
  bannerOf,
  buildPagesSite,
  pageFrom,
} from "../lib/pages-site.js";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/** The reading's name in the site. */
const AUDIO_NAME = path.posix.basename(AUDIO_FILE);

/** The paragraphs of a README whose banner is in the form the builder reads. */
const README_PARAGRAPHS = Object.freeze([
  "# A Repo",
  '![The picture. In Sindarin, the language of a house: Mae govannen.](./assets/a.jpeg "A Repo")',
  "*The picture.*",
  "*In Sindarin, the language of a house: Mae govannen.*",
  "[Listen to the caption in Sindarin](https://example.github.io/a-repo/)",
  "## Overview",
]);

/**
 * A README made of the sample's paragraphs, some of them changed.
 *
 * @param {Object<number, string|null>} [changes] - By its place in the
 *   sample, a paragraph to put in place of the sample's, or null to leave
 *   it out
 * @returns {string} The README's text
 */
function readmeWith(changes = {}) {
  return README_PARAGRAPHS.map((paragraph, place) =>
    Object.hasOwn(changes, place) ? changes[place] : paragraph,
  )
    .filter((paragraph) => paragraph !== null)
    .join("\n\n");
}

/**
 * The banner of this repo's README.
 *
 * @returns {ReturnType<typeof bannerOf>} The banner, as the builder reads it
 */
function repoBanner() {
  return bannerOf(fs.readFileSync(path.join(REPO_TOP, "README.md"), "utf8"));
}

/**
 * Runs the builder's command line.
 *
 * @param {string[]} args - Its arguments
 * @returns {{status: number, stdout: string, stderr: string}} How it ended
 *   and what it printed
 */
function runBuilder(args) {
  return spawnSync(
    process.execPath,
    [path.join(REPO_TOP, "bin", "build-pages-site.js"), ...args],
    { encoding: "utf8" },
  );
}

describe("the README's banner, as the site's builder reads it", () => {
  it("gives the image's alt text, the caption's English and Sindarin, and the link beneath them", () => {
    assert.deepEqual(bannerOf(readmeWith()), {
      alt: "The picture. In Sindarin, the language of a house: Mae govannen.",
      english: "The picture.",
      sindarinLead: "In Sindarin, the language of a house:",
      sindarin: "Mae govannen.",
      linkWords: "Listen to the caption in Sindarin",
      linkAddress: "https://example.github.io/a-repo/",
    });
  });

  it("takes a paragraph written over several lines as one line", () => {
    const banner = bannerOf(
      readmeWith({
        3: "*In Sindarin, the language\nof a house: Mae\n govannen.*",
      }),
    );
    assert.equal(banner.sindarinLead, "In Sindarin, the language of a house:");
    assert.equal(banner.sindarin, "Mae govannen.");
  });

  it("keeps a colon in the Sindarin, which the first colon alone introduces", () => {
    const banner = bannerOf(
      readmeWith({
        3: "*In Sindarin, the language of a house: Ithil bant: lîr.*",
      }),
    );
    assert.equal(banner.sindarin, "Ithil bant: lîr.");
  });

  it("refuses a README with no image in a paragraph of its own", () => {
    assert.throws(() => bannerOf(readmeWith({ 1: null })), /has no banner/);
  });

  it("refuses a caption that is not two paragraphs in italics", () => {
    assert.throws(
      () => bannerOf(readmeWith({ 3: null })),
      /has 1 paragraphs in italics/,
    );
    assert.throws(
      () => bannerOf(readmeWith({ 3: "*One.*\n\n*Two.*" })),
      /has 3 paragraphs in italics/,
    );
  });

  it("refuses a second paragraph that does not introduce its Sindarin", () => {
    assert.throws(
      () => bannerOf(readmeWith({ 3: "*Mae govannen.*" })),
      /does not open with "In Sindarin, "/,
    );
  });

  it("refuses a caption with no link beneath it", () => {
    assert.throws(
      () => bannerOf(readmeWith({ 4: null })),
      /not followed by a link/,
    );
    assert.throws(
      () => bannerOf(readmeWith({ 4: null, 5: null })),
      /not followed by a link/,
    );
  });
});

describe("a page's values", () => {
  it("are written in place of their names, with the characters HTML reads as markup written as text", () => {
    assert.equal(
      pageFrom('<h1>{{heading}}</h1><a href="{{audio}}">{{audio}}</a>', {
        heading: `Tom & "Jerry" <'s>`,
        audio: "a.mp3",
      }),
      '<h1>Tom &amp; &quot;Jerry&quot; &lt;&#39;s&gt;</h1><a href="a.mp3">a.mp3</a>',
    );
    assert.equal(asHtmlText("Thrór's Map"), "Thrór&#39;s Map");
  });

  it("stop the build when the page asks for one the site has not", () => {
    assert.throws(
      () => pageFrom("<h1>{{title}}</h1>", {}),
      /asks for \{\{title\}\}, a value the site has not/,
    );
  });

  it("stop the build when the page has no place for one", () => {
    assert.throws(
      () => pageFrom("<h1>{{heading}}</h1>", { heading: "A", audio: "a.mp3" }),
      /has no place for \{\{audio\}\}/,
    );
  });
});

describe("the site built from this repo", () => {
  /** A temp folder of the test's own, and the site built in a new folder inside it. */
  let folder;
  let site;
  let names;
  let page;

  before(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), "pages-site-"));
    site = path.join(folder, "site");
    names = buildPagesSite(REPO_TOP, site);
    page = fs.readFileSync(path.join(site, "index.html"), "utf8");
  });

  after(() => {
    fs.rmSync(folder, { recursive: true, force: true });
  });

  it("is the page and the reading's audio file, in a folder made for them", () => {
    assert.deepEqual(names, ["index.html", AUDIO_NAME]);
    assert.deepEqual(fs.readdirSync(site).sort(), [...names].sort());
  });

  it("has one player, with its controls, which plays the reading when its play button is pressed and not before", () => {
    assert.equal(page.split("<audio").length, 2);
    const player = /<audio\b[^>]*>/.exec(page)[0];
    assert.match(player, /\scontrols\s/);
    assert.ok(player.includes(` src="${AUDIO_NAME}"`), "it plays the reading");
    assert.doesNotMatch(page, /autoplay/);
    assert.doesNotMatch(page, /<script/);
  });

  it("holds the reading as the repo keeps it", () => {
    const reading = fs.readFileSync(path.join(site, AUDIO_NAME));
    assert.ok(reading.length > 100_000, "the audio file holds a reading");
    assert.ok(
      reading.equals(fs.readFileSync(path.join(REPO_TOP, AUDIO_FILE))),
      "the site's audio file is the repo's",
    );
  });

  it("shows the README's caption: the link's words as its heading, the Sindarin marked as Sindarin, and the English", () => {
    const banner = repoBanner();
    assert.ok(page.includes(`<h1>${asHtmlText(banner.linkWords)}</h1>`));
    assert.ok(page.includes(`<p>${asHtmlText(banner.sindarinLead)}</p>`));
    assert.ok(page.includes(` lang="sjn">${asHtmlText(banner.sindarin)}</p>`));
    assert.ok(page.includes(`<p>${asHtmlText(banner.english)}</p>`));
    assert.doesNotMatch(page, /\{\{/);
  });

  it("names the Sindarin as the words of what the player plays", () => {
    const details = / aria-details="([\w-]+)"/.exec(page);
    assert.notEqual(details, null);
    assert.ok(page.includes(` id="${details[1]}" lang="sjn">`));
  });

  it("is built again over an earlier build", () => {
    assert.deepEqual(buildPagesSite(REPO_TOP, site), names);
  });

  it("is refused a folder that holds another file, and nothing is written there", () => {
    const other = path.join(folder, "other");
    fs.mkdirSync(other);
    fs.writeFileSync(path.join(other, "notes.txt"), "notes");
    assert.throws(
      () => buildPagesSite(REPO_TOP, other),
      /holds notes\.txt, which the site does not/,
    );
    assert.deepEqual(fs.readdirSync(other), ["notes.txt"]);
  });
});

describe("the builder's command line", () => {
  /** A temp folder of the test's own. */
  let folder;

  before(() => {
    folder = fs.mkdtempSync(path.join(os.tmpdir(), "pages-site-cli-"));
  });

  after(() => {
    fs.rmSync(folder, { recursive: true, force: true });
  });

  it("builds the site in the folder named and prints each file, with exit code 0", () => {
    const site = path.join(folder, "site");
    const { status, stdout, stderr } = runBuilder([site]);
    assert.equal(stderr, "");
    assert.equal(status, 0);
    assert.deepEqual(stdout.trim().split("\n"), [
      path.join(site, "index.html"),
      path.join(site, AUDIO_NAME),
    ]);
    assert.deepEqual(fs.readdirSync(site).sort(), ["index.html", AUDIO_NAME]);
  });

  it("ends with exit code 1, and says why, for a folder that holds another file", () => {
    const other = path.join(folder, "other");
    fs.mkdirSync(other);
    fs.writeFileSync(path.join(other, "notes.txt"), "notes");
    const { status, stdout, stderr } = runBuilder([other]);
    assert.equal(status, 1);
    assert.equal(stdout, "");
    assert.match(stderr, /^Error: .*holds notes\.txt/);
  });

  it("ends with exit code 1 when no folder is named", () => {
    const { status, stderr } = runBuilder([]);
    assert.equal(status, 1);
    assert.match(stderr, /missing required argument 'folder'/);
  });
});
