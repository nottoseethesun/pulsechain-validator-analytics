/**
 * Tests of the files of a user's that a clone kept in its own folders
 * (`tools/migration/files-left-in-clone.js`): finding them, the problem
 * that stops a command that would read one, and their move to the folder
 * of the user's own files, which `bin/migrate-to-config-under-home-dir.js`
 * runs.
 * The functions are handed a clone and a folder of the user's own files
 * of each test's own, in a temp folder, so no test finds or moves a file
 * of the repo's. The commands' stops are run through the run helper,
 * which hides the files a clone of the owner's may hold, each test
 * handing its command such a file as a stand-in.
 * @module test/files-left-in-clone.test
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  CLONE_FILES,
  filesLeftInClone,
  leftInCloneProblem,
  moveFilesLeftInClone,
} from "../tools/migration/files-left-in-clone.js";
import { noOwnSettings, repoTop, run } from "./helpers/command-line-run.js";

/** The program the problem names, which moves the files. */
const MIGRATE = "node bin/migrate-to-config-under-home-dir.js";

/**
 * A clone and a folder of the user's own files of a test's own, in a new
 * temp folder, the clone holding the files given.
 *
 * @param {Object<string, string>} files - The text of each file, by its path from the clone's top folder
 * @returns {{top: string, clone: string, own: string}} The temp folder, the clone's top folder and the folder of the user's own files, which is not made
 */
function cloneHolding(files) {
  const top = fs.mkdtempSync(path.join(os.tmpdir(), "pva-files-left-"));
  const clone = path.join(top, "clone");
  for (const [file, text] of Object.entries(files)) {
    fs.mkdirSync(path.dirname(path.join(clone, file)), { recursive: true });
    fs.writeFileSync(path.join(clone, file), text);
  }
  return { top, clone, own: path.join(top, "own") };
}

/**
 * The environment that hands a command a file of a user's in the repo's
 * folders, as a stand-in, with the stand-ins of `noOwnSettings`.
 *
 * @param {string} file - Its path from the repo's top folder
 * @returns {{STAND_IN_SETTINGS: string}} The variable
 */
function withCloneFile(file) {
  return {
    STAND_IN_SETTINGS: JSON.stringify({
      ...JSON.parse(noOwnSettings().STAND_IN_SETTINGS),
      [path.join(repoTop(), file)]: "{}",
    }),
  };
}

describe("the files of a user's that a clone kept", () => {
  it("are found in the clone's folders, those of the files named alone", () => {
    const { top, clone } = cloneHolding({
      "config.json": "{}",
      "get-validator-payments/config.json": "{}",
    });
    try {
      assert.deepEqual(filesLeftInClone(clone, CLONE_FILES), [
        path.join(clone, "config.json"),
        path.join(clone, "get-validator-payments/config.json"),
      ]);
      assert.deepEqual(
        filesLeftInClone(clone, ["fetch-execution-address/config.json"]),
        [],
      );
    } finally {
      fs.rmSync(top, { recursive: true });
    }
  });

  it("stop a command that reads one with a problem naming each file left, the folder the programs read them from, and the program that moves them, and none that reads none", () => {
    const { top, clone, own } = cloneHolding({
      "config.json": "{}",
      "api-keys.json": "{}",
    });
    try {
      assert.equal(
        leftInCloneProblem(clone, ["config.json", "api-keys.json"], own),
        `${path.join(clone, "config.json")}, ${path.join(clone, "api-keys.json")} are no longer read: the programs read your files from ${own}. Run ${MIGRATE} in the clone's top folder to move them there.`,
      );
      assert.equal(
        leftInCloneProblem(clone, ["get-validator-payments/config.json"], own),
        null,
      );
    } finally {
      fs.rmSync(top, { recursive: true });
    }
  });

  it("are moved, each to its path in the folder of the user's own files, made with the folders it lies in, with its text and its mode, and none is left in the clone", () => {
    const texts = Object.fromEntries(
      CLONE_FILES.map((file) => [file, JSON.stringify({ file })]),
    );
    const { top, clone, own } = cloneHolding(texts);
    fs.chmodSync(path.join(clone, "api-keys.json"), 0o600);
    try {
      const { moved, refused } = moveFilesLeftInClone(clone, own);
      assert.deepEqual(refused, []);
      assert.deepEqual(
        moved,
        CLONE_FILES.map((file) => ({
          from: path.join(clone, file),
          to: path.join(own, file),
        })),
      );
      for (const file of CLONE_FILES) {
        assert.equal(
          fs.readFileSync(path.join(own, file), "utf8"),
          texts[file],
        );
        assert.equal(fs.existsSync(path.join(clone, file)), false);
      }
      assert.equal(
        fs.statSync(path.join(own, "api-keys.json")).mode & 0o777,
        0o600,
      );
      assert.deepEqual(moveFilesLeftInClone(clone, own), {
        moved: [],
        refused: [],
      });
    } finally {
      fs.rmSync(top, { recursive: true });
    }
  });

  it("are moved none of when any is at its new path already, which is named", () => {
    const { top, clone, own } = cloneHolding({
      "config.json": "clone's",
      "get-validator-payments/config.json": "clone's",
    });
    const kept = path.join(own, "get-validator-payments/config.json");
    fs.mkdirSync(path.dirname(kept), { recursive: true });
    fs.writeFileSync(kept, "own");
    try {
      assert.deepEqual(moveFilesLeftInClone(clone, own), {
        moved: [],
        refused: [
          {
            from: path.join(clone, "get-validator-payments/config.json"),
            to: kept,
          },
        ],
      });
      assert.equal(fs.readFileSync(kept, "utf8"), "own");
      assert.equal(fs.existsSync(path.join(own, "config.json")), false);
      for (const file of ["config.json", "get-validator-payments/config.json"])
        assert.equal(
          fs.readFileSync(path.join(clone, file), "utf8"),
          "clone's",
        );
    } finally {
      fs.rmSync(top, { recursive: true });
    }
  });
});

describe("a command whose file of a user's is left in the clone's folders", () => {
  for (const { start, args, file } of [
    {
      start: "bin/end-user/fetch-execution-address.js",
      args: ["--ids", "1"],
      file: "fetch-execution-address/config.json",
    },
    {
      start: "bin/end-user/get-validator-payments.js",
      args: [
        ...["--ids", "1", "--start", "2026-01-01 00:00:00"],
        ...["--end", "2026-01-01 00:00:01", "--tz", "UTC"],
      ],
      file: "get-validator-payments/config.json",
    },
    {
      start: "bin/end-user/manage-api-keys.js",
      args: [],
      file: "api-keys.json",
    },
  ]) {
    it(`${start} stops, with exit code 1, naming ${file} and the program that moves it`, async () => {
      const ended = await run(
        path.join(repoTop(), start),
        args,
        undefined,
        withCloneFile(file),
      );
      assert.equal(ended.code, 1);
      assert.ok(
        ended.stderr.includes(
          `${path.join(repoTop(), file)} is no longer read`,
        ),
        ended.stderr,
      );
      assert.ok(ended.stderr.includes(MIGRATE), ended.stderr);
    });
  }
});
