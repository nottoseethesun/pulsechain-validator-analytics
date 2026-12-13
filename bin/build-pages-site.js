/**
 * The builder of the repo's site on GitHub Pages:
 * `npm run build-pages-site -- <folder>`.
 * @module bin/build-pages-site
 *
 * What: builds the site in a folder: the page that the link under the
 * README's banner opens, which plays the spoken reading of the banner's
 * caption in Sindarin, an Elvish language of J. R. R. Tolkien's, and the
 * reading's audio file. The deploy workflow,
 * `.github/workflows/pages.yml`, runs it, and so does a developer who
 * wants to see the page before it is deployed. `--help` gives its
 * argument, examples and exit codes; `docs/engineering.md` describes the
 * site.
 *
 * How: the work is in `lib/pages-site.js`. This file declares the command
 * line with commander, hands the builder the repo's top folder and the
 * folder named, and prints each file written. It sets the run to end
 * quietly when the program reading its output stops reading.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { Command } from "commander";
import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import { buildPagesSite } from "../lib/pages-site.js";

/** The repo's top folder, which holds the README, the page and the audio file. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/** What the help says after the options. */
const HELP_AFTER = `
The site is two files: index.html, the page that the link under the
README's banner opens, with a player for the spoken reading of the
banner's caption in Sindarin, and the reading's audio file. The page's
words are the README's: the builder takes the caption and the link's words
from README.md and writes them into pages-site/index.html, so the caption
is kept in one place. The folder is made when it is not there. A folder
that holds any file but those two is refused, and nothing is written.

Examples:
  The site as the deploy workflow builds it, in _site, which git ignores;
  _site/index.html then opens in a browser:
    $ npm run build-pages-site -- _site
  The same in another folder, to look at the page before it is deployed:
    $ npm run build-pages-site -- ~/pages-site-preview

Exit codes:
  0  the site was built, and each file written was printed
  1  a mistake in the arguments, a folder that holds other files, a
     README whose banner is not in the form the builder reads, or a page
     that asks for a value the site has not or has no place for one`;

/**
 * Builds the command line.
 *
 * @returns {import('commander').Command} The command, with its action
 */
function buildCommand() {
  return new Command("build-pages-site")
    .description(
      "Builds the repo's site on GitHub Pages in a folder: the page that plays the spoken reading of the README banner's caption in Sindarin, and the reading's audio file.",
    )
    .argument(
      "<folder>",
      "the folder to build the site in: new, empty, or holding an earlier build alone",
    )
    .addHelpText("after", HELP_AFTER)
    .action((folder) => {
      try {
        for (const name of buildPagesSite(REPO_TOP, folder)) {
          console.log(path.join(folder, name));
        }
      } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exitCode = 1;
      }
    });
}

endQuietlyWhenOutputCloses();
await buildCommand().parseAsync(process.argv);
