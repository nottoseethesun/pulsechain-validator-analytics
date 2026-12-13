/**
 * Tests that hold the copies of the README banner's caption to each
 * other: the banner image's alt text, the caption beneath the image, the
 * Sindarin sentences of `assets/sindarin/caption.gloss.json`, which the
 * spoken reading is made from, the record of their words in
 * `assets/sindarin/caption.words.json`, and the link to that reading's
 * audio file.
 * @module test/readme-banner-caption.test
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/** The words that open the caption's Sindarin paragraph, up to its colon. */
const SINDARIN_LEAD = /^In Sindarin, [^:]+: /;

/** A Markdown image on a line of its own: its alt text, file and title. */
const IMAGE_LINE = /^!\[(.*)\]\((\S+) "[^"]*"\)$/;

/** A Markdown link on a line of its own: its words and its file. */
const LINK_LINE = /^\[([^\]]+)\]\((\S+)\)$/;

/** A word of a Sindarin sentence, with the apostrophe of a lost g. */
const SINDARIN_WORD = /['’]?\p{L}+/gu;

/**
 * A file of `assets/sindarin/`, read as JSON.
 *
 * @param {string} name - The file's name
 * @returns {object} What the file holds
 */
function sindarinFile(name) {
  return JSON.parse(
    fs.readFileSync(path.join(REPO_TOP, "assets", "sindarin", name), "utf8"),
  );
}

/**
 * The README's paragraphs from its banner image on.
 *
 * @returns {string[]} Each paragraph as one line, the image's first
 */
function paragraphsFromBanner() {
  const paragraphs = fs
    .readFileSync(path.join(REPO_TOP, "README.md"), "utf8")
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim());
  return paragraphs.slice(
    paragraphs.findIndex((paragraph) => IMAGE_LINE.test(paragraph)),
  );
}

/**
 * The banner as the README writes it.
 *
 * @returns {{alt: string, caption: string[], after: string}} The image's
 *   alt text, the caption's paragraphs without their italics' asterisks,
 *   and the paragraph that follows the caption
 */
function banner() {
  const [image, ...rest] = paragraphsFromBanner();
  const end = rest.findIndex((paragraph) => !/^\*.*\*$/.test(paragraph));
  return {
    alt: IMAGE_LINE.exec(image)[1],
    caption: rest.slice(0, end).map((paragraph) => paragraph.slice(1, -1)),
    after: rest[end],
  };
}

/**
 * The caption's Sindarin sentences, as the gloss keeps them.
 *
 * @returns {string[]} The sentences, in order
 */
function glossSentences() {
  return sindarinFile("caption.gloss.json").sentences.map(
    (sentence) => sentence.sindarin,
  );
}

/**
 * The words of a list, in lower case, each once, in alphabetical order.
 *
 * @param {string[]} words - The words
 * @returns {string[]} The different words
 */
function differentWords(words) {
  return [...new Set(words.map((word) => word.toLowerCase()))].sort();
}

describe("the README banner's caption", () => {
  it("is the image's alt text, word for word, in two paragraphs", () => {
    const { alt, caption } = banner();
    assert.equal(caption.length, 2);
    assert.equal(caption.join(" "), alt);
  });

  it("gives in Sindarin the sentences the gloss keeps, in their order", () => {
    const [, sindarin] = banner().caption;
    assert.match(sindarin, SINDARIN_LEAD);
    assert.equal(
      sindarin.replace(SINDARIN_LEAD, ""),
      glossSentences().join(" "),
    );
  });

  it("has each word of its Sindarin sentences in the word record, which holds no other", () => {
    const recorded = sindarinFile("caption.words.json").words;
    assert.deepEqual(
      differentWords(recorded.map((word) => word.form)),
      differentWords(glossSentences().join(" ").match(SINDARIN_WORD)),
    );
  });

  it("is followed by a link to the audio file of its Sindarin reading", () => {
    const link = LINK_LINE.exec(banner().after);
    assert.notEqual(link, null);
    assert.match(link[1], /^Listen to the caption in Sindarin, /);
    assert.match(link[2], /^\.\/assets\/[\w-]+\.mp3$/);
    const audio = fs.readFileSync(path.join(REPO_TOP, link[2]));
    assert.ok(audio.length > 100_000, "the audio file holds a reading");
  });
});
