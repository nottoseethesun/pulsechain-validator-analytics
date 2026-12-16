/**
 * A preload for the tests' runs of the command lines, which hides from
 * `fs.existsSync` the files of a user's that a clone kept in its own
 * folders (`CLONE_FILES`, `tools/migration/files-left-in-clone.js`), so
 * a run in a clone that still holds them, as the owner's may, goes as in
 * any other clone, and no test depends on the owner's files. It is
 * loaded before crypto-price-fetchers' preload of stand-in settings,
 * whose stand-ins are found first, so a test hands a run such a file
 * through a stand-in.
 * @module test/helpers/clone-files-hidden-preload
 */

import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CLONE_FILES } from "../../tools/migration/files-left-in-clone.js";

/** The repo's top folder, two above this one. */
const REPO_TOP = fileURLToPath(new URL("../..", import.meta.url));

/** The files hidden, each by its full path. */
const HIDDEN = new Set(CLONE_FILES.map((file) => path.join(REPO_TOP, file)));

const { existsSync } = fs;

fs.existsSync = (file) =>
  !HIDDEN.has(
    path.resolve(file instanceof URL ? fileURLToPath(file) : String(file)),
  ) && existsSync(file);
syncBuiltinESMExports();
