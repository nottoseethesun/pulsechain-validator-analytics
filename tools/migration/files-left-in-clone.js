/**
 * The files of a user's that a clone of the repo kept in its own folders,
 * where no program reads them now: each command that would read one stops
 * while it is left there, and `bin/migrate-to-config-under-home-dir.js`
 * moves them to the folder of the user's own files.
 * @module tools/migration/files-left-in-clone
 *
 * What: a clone of an earlier version kept the user's files beside the
 * shipped defaults: the key store's `config.json` and `api-keys.json` at
 * its top, and each tool's `config.json` in the tool's folder. Every
 * program now reads them from the folder of the user's own files
 * (`lib/own-folder.js`), each at the same path under it. A clone updated
 * with its files still in place would run on the shipped defaults, so a
 * command stops while a file it would read is left in the clone, and
 * names the program that moves them.
 *
 * How: a file is left when `fs.existsSync` finds it. A move copies the
 * file, refusing one already at its new path (`COPYFILE_EXCL`), which
 * keeps its mode, `api-keys.json`'s 0600 among them, and works across
 * file systems, then removes it from the clone. When any file is at its
 * new path already, none is moved.
 *
 * Fit: the address lookup's and the payments calculator's command lines
 * and the key manager's start file stop on `leftInCloneProblem`, and the
 * migrate program runs `moveFilesLeftInClone`. It serves a one-time
 * migration, so it is in `tools/migration/`, apart from `lib/`, whose
 * code lasts. It imports no package, as `lib/`'s files do, so a tool of a
 * clone runs with the packages its own folder installs.
 */

import fs from "node:fs";
import path from "node:path";

/** The program that moves the files, run in the clone's top folder. */
const MIGRATE = "node bin/migrate-to-config-under-home-dir.js";

/**
 * Each file of a user's that a clone kept, by its path from the clone's
 * top folder, which is its path from the folder of the user's own files
 * too.
 */
export const CLONE_FILES = Object.freeze([
  "config.json",
  "api-keys.json",
  "fetch-execution-address/config.json",
  "get-validator-payments/config.json",
]);

/**
 * The files named that are left in the clone's folders.
 *
 * @param {string} cloneTop - The clone's top folder
 * @param {readonly string[]} files - Paths from it, among `CLONE_FILES`
 * @returns {string[]} The full path of each file named that is there
 */
export function filesLeftInClone(cloneTop, files) {
  return files
    .map((file) => path.join(cloneTop, file))
    .filter((file) => fs.existsSync(file));
}

/**
 * What stops a command that would read a file left in the clone's
 * folders: the files left, where they are read now, and the program that
 * moves them there.
 *
 * @param {string} cloneTop - The clone's top folder, or the installed package's, which holds no such file
 * @param {readonly string[]} files - The files the command reads, by their paths from it
 * @param {string} ownTop - The folder of the user's own files
 * @returns {?string} The problem, or null when no file named is left
 */
export function leftInCloneProblem(cloneTop, files, ownTop) {
  const left = filesLeftInClone(cloneTop, files);
  if (left.length === 0) return null;
  const are = left.length === 1 ? "is" : "are";
  return `${left.join(", ")} ${are} no longer read: the programs read your files from ${ownTop}. Run ${MIGRATE} in the clone's top folder to move them there.`;
}

/**
 * Moves each file of a user's left in the clone's folders to its path in
 * the folder of the user's own files, making the folders it lies in, or
 * none, when any of them is at its new path already.
 *
 * @param {string} cloneTop - The clone's top folder
 * @param {string} ownTop - The folder of the user's own files
 * @returns {{moved: {from: string, to: string}[], refused: {from: string, to: string}[]}} The files moved, or, when none was, those already at their new paths
 */
export function moveFilesLeftInClone(cloneTop, ownTop) {
  const moves = filesLeftInClone(cloneTop, CLONE_FILES).map((from) => ({
    from,
    to: path.join(ownTop, path.relative(cloneTop, from)),
  }));
  const refused = moves.filter(({ to }) => fs.existsSync(to));
  if (refused.length > 0) return { moved: [], refused };
  for (const { from, to } of moves) {
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.copyFileSync(from, to, fs.constants.COPYFILE_EXCL);
    fs.rmSync(from);
  }
  return { moved: moves, refused: [] };
}
