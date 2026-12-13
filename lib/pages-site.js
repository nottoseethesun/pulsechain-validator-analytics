/**
 * The repo's site on GitHub Pages: the page that the link under the
 * README's banner opens, which plays the spoken reading of the banner's
 * caption in Sindarin, an Elvish language of J. R. R. Tolkien's.
 * @module lib/pages-site
 *
 * What: reads the banner as the README writes it, its image, its caption
 * in English and in Sindarin and the link beneath them; writes the
 * caption into the page of `pages-site/index.html`; and builds the site,
 * that page and the reading's audio file, in a folder.
 *
 * How: the README is the one home of the caption's words. The page keeps
 * a name between `{{` and `}}` where each value goes, and `pageFrom`
 * writes the values in, with the characters HTML reads as markup written
 * as text. A README whose banner is not in the form read here, a page
 * that asks for a value the site has not, and a page that leaves one out
 * each stop the build, so a change to either file that would drop words
 * from the page is found when the site is built, which the tests do.
 */

import fs from "node:fs";
import path from "node:path";

/** The reading's audio file, from the repo's top folder. */
export const AUDIO_FILE = "assets/readme-banner-caption_sindarin-language.mp3";

/** The page, with its names between `{{` and `}}`, from the repo's top folder. */
const PAGE_FILE = "pages-site/index.html";

/** The page's name in the site: the file a web server gives for a folder. */
const PAGE_NAME = "index.html";

/** A Markdown image on a line of its own: its alt text, file and title. */
const IMAGE_LINE = /^!\[(.*)\]\((\S+) "[^"]*"\)$/;

/** A Markdown paragraph in italics: its words. */
const ITALIC_LINE = /^\*(.*)\*$/;

/** The caption's Sindarin paragraph: its words up to the colon, then the Sindarin. */
const SINDARIN_PARAGRAPH = /^(In Sindarin, [^:]+:) (.+)$/;

/** A Markdown link on a line of its own: its words and its address. */
const LINK_LINE = /^\[([^\]]+)\]\((\S+)\)$/;

/** A name in the page that a value is written in place of. */
const PAGE_NAME_MARK = /\{\{(\w+)\}\}/g;

/** Each character HTML reads as markup, with how it is written as text. */
const AS_TEXT = Object.freeze({
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
});

/**
 * The README's paragraphs from its banner image on.
 *
 * @param {string} readme - The README's text
 * @returns {string[]} Each paragraph as one line, the image's first
 * @throws {Error} When the README has no image on a line of its own
 */
function paragraphsFromBanner(readme) {
  const paragraphs = readme
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim().replace(/\s*\n\s*/g, " "));
  const image = paragraphs.findIndex((paragraph) => IMAGE_LINE.test(paragraph));
  if (image === -1) {
    throw new Error(
      "the README has no banner: an image with a title, in a paragraph of its own",
    );
  }
  return paragraphs.slice(image);
}

/**
 * The banner as the README writes it: its image, the caption beneath it
 * in two paragraphs in italics, the English and then the Sindarin, and
 * the link beneath the caption.
 *
 * @param {string} readme - The README's text
 * @returns {{alt: string, english: string, sindarinLead: string,
 *   sindarin: string, linkWords: string, linkAddress: string}} The
 *   image's alt text; the caption's English; the words that introduce
 *   its Sindarin, up to their colon; the Sindarin; and the link's words
 *   and address
 * @throws {Error} When the banner is not in that form
 */
export function bannerOf(readme) {
  const [image, ...rest] = paragraphsFromBanner(readme);
  const end = rest.findIndex((paragraph) => !ITALIC_LINE.test(paragraph));
  const caption = rest
    .slice(0, end === -1 ? rest.length : end)
    .map((paragraph) => ITALIC_LINE.exec(paragraph)[1]);
  if (caption.length !== 2) {
    throw new Error(
      `the README's banner has ${caption.length} paragraphs in italics beneath it, where its caption is two: the English, then the Sindarin`,
    );
  }
  const sindarin = SINDARIN_PARAGRAPH.exec(caption[1]);
  if (sindarin === null) {
    throw new Error(
      'the second paragraph of the README\'s caption does not open with "In Sindarin, ", then the words that introduce it, a colon and the Sindarin',
    );
  }
  const link = LINK_LINE.exec(end === -1 ? "" : rest[end]);
  if (link === null) {
    throw new Error(
      "the README's caption is not followed by a link in a paragraph of its own",
    );
  }
  return {
    alt: IMAGE_LINE.exec(image)[1],
    english: caption[0],
    sindarinLead: sindarin[1],
    sindarin: sindarin[2],
    linkWords: link[1],
    linkAddress: link[2],
  };
}

/**
 * A text as HTML shows it: each character HTML reads as markup written as
 * text.
 *
 * @param {string} text - The text
 * @returns {string} The text, to go between tags or in an attribute
 */
export function asHtmlText(text) {
  return text.replace(/[&<>"']/g, (character) => AS_TEXT[character]);
}

/**
 * A page with its values written in: each `{{name}}` gives way to the
 * value of that name, as HTML text.
 *
 * @param {string} page - The page, with a name between `{{` and `}}`
 *   where each value goes
 * @param {Object<string, string>} values - The values, by name
 * @returns {string} The page as a browser reads it
 * @throws {Error} When the page asks for a name with no value, or shows
 *   no place for a value
 */
export function pageFrom(page, values) {
  const written = new Set();
  const filled = page.replace(PAGE_NAME_MARK, (mark, name) => {
    if (!Object.hasOwn(values, name)) {
      throw new Error(`the page asks for ${mark}, a value the site has not`);
    }
    written.add(name);
    return asHtmlText(values[name]);
  });
  const leftOut = Object.keys(values).filter((name) => !written.has(name));
  if (leftOut.length > 0) {
    throw new Error(
      `the page has no place for ${leftOut.map((name) => `{{${name}}}`).join(", ")}`,
    );
  }
  return filled;
}

/**
 * The files of a folder that are not the site's.
 *
 * @param {string} folder - The folder, which need not be there
 * @param {string[]} names - The names of the site's files
 * @returns {string[]} The names of the other files and folders in it
 */
function otherFilesIn(folder, names) {
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder).filter((name) => !names.includes(name));
}

/**
 * Builds the site in a folder: the page, with the README's caption
 * written in, and the reading's audio file beside it.
 *
 * @param {string} repoTop - The repo's top folder, which holds the
 *   README, the page and the audio file
 * @param {string} folder - The folder to build in, made when it is not
 *   there
 * @returns {string[]} The names of the files written, the page's first
 * @throws {Error} When the folder holds a file that is not the site's,
 *   when the README's banner is not in the form `bannerOf` reads, or when
 *   the page and the site's values do not match; nothing is written then
 */
export function buildPagesSite(repoTop, folder) {
  const audioName = path.posix.basename(AUDIO_FILE);
  const names = [PAGE_NAME, audioName];
  const others = otherFilesIn(folder, names);
  if (others.length > 0) {
    throw new Error(
      `${folder} holds ${others.join(", ")}, which the site does not: name a folder that is new, empty, or holds an earlier build alone`,
    );
  }
  const banner = bannerOf(
    fs.readFileSync(path.join(repoTop, "README.md"), "utf8"),
  );
  const page = pageFrom(
    fs.readFileSync(path.join(repoTop, PAGE_FILE), "utf8"),
    {
      heading: banner.linkWords,
      audio: audioName,
      sindarinLead: banner.sindarinLead,
      sindarin: banner.sindarin,
      english: banner.english,
    },
  );
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, PAGE_NAME), page);
  fs.copyFileSync(path.join(repoTop, AUDIO_FILE), path.join(folder, audioName));
  return names;
}
