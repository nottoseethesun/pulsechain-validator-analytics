#!/usr/bin/env node
/**
 * Moves the files of a user's that a clone of the repo kept in its own
 * folders to the folder of the user's own files, where every program
 * reads them: `node bin/migrate-to-config-under-home-dir.js`, run in the
 * clone's top folder.
 * @module bin/migrate-to-config-under-home-dir
 *
 * What: each command that would read a file left in the clone stops, and
 * names this program (`../tools/migration/files-left-in-clone.js`). It
 * moves each such file to the same path in the folder of the user's own
 * files (`../lib/own-folder.js`), and prints each move; when any file is
 * there already, it moves none, and names each, for the user to keep the
 * one wanted.
 *
 * Fit: only a clone has such files, so the package on npm does not ship
 * this program.
 */

import { fileURLToPath } from "node:url";
import { Command } from "commander";
import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import { settingsFolder } from "crypto-price-fetchers/lib/home-folders";
import {
  CLONE_FILES,
  moveFilesLeftInClone,
} from "../tools/migration/files-left-in-clone.js";
import { ownFolder } from "../lib/own-folder.js";

/** The clone's top folder, one above this one. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/**
 * The help's closing text: the files it moves, where to, and its
 * examples and exit codes.
 *
 * @param {string} ownTop - The folder of the user's own files
 * @returns {string} The text
 */
function helpAfter(ownTop) {
  return `
Every program reads your files from the folder of your own files:
  ${ownTop}
which is pulsechain-validator-analytics in ~/.config, or in the folder
XDG_CONFIG_HOME names. A clone of an earlier version kept them in its own
folders, where a command that would read one now stops, and names this
program. It moves each of these files the clone holds to the same path
there, making the folders it lies in:
  ${CLONE_FILES.join("\n  ")}
When any of them is there already, it moves none, and names each, for
you to keep the one you want.

Examples:
  Move your files out of the clone, in its top folder, after git pull:
    $ node bin/migrate-to-config-under-home-dir.js

Exit codes:
  0  each file left in the clone was moved, and printed, or none was left
  1  a file already in the folder of your own files, so none was moved,
     or a move that failed`;
}

/**
 * The command line.
 *
 * @param {string} ownTop - The folder of the user's own files
 * @returns {import('commander').Command} The command
 */
function buildCommand(ownTop) {
  return new Command("migrate-to-config-under-home-dir")
    .description(
      "Moves your settings and api keys out of a clone's folders, to the folder of your own files, where every program reads them.",
    )
    .addHelpText("after", helpAfter(ownTop))
    .action(() => {
      try {
        const { moved, refused } = moveFilesLeftInClone(REPO_TOP, ownTop);
        for (const { from, to } of refused) {
          console.error(`Error: ${to} is there already, so ${from} stays.`);
        }
        if (refused.length > 0) {
          console.error("No file was moved.");
          process.exitCode = 1;
          return;
        }
        if (moved.length === 0) {
          console.log("No file of yours is left in the clone's folders.");
        }
        for (const { from, to } of moved) console.log(`Moved ${from} to ${to}`);
      } catch (error) {
        console.error(`Error: ${error.message}`);
        process.exitCode = 1;
      }
    });
}

endQuietlyWhenOutputCloses();
await buildCommand(ownFolder(settingsFolder)).parseAsync(process.argv);
