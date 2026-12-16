/**
 * Tests of this repo's use of crypto-price-fetchers' migration code
 * (`crypto-price-fetchers/util/migration/files-left-in-clone`), whose
 * own tests cover finding the files of a user's that a clone kept in its
 * own folders, the problem that names them and their move: this repo's
 * list of those files (`tools/migration/clone-files.js`), each ignored by
 * git, the migrate program's help, and the stop of each command while one
 * is left in the clone, which a run that asks for a help passes.
 * A command is handed such a file through a stand-in, the run helper
 * hiding the others, which a clone of the owner's may hold, so no test
 * finds or moves a file of the owner's; the migrate program is run only
 * for its help, which moves nothing.
 * @module test/files-left-in-clone.test
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import path from "node:path";
import { MIGRATE_COMMAND } from "crypto-price-fetchers/util/migration/files-left-in-clone";
import { CLONE_FILES } from "../tools/migration/clone-files.js";
import { noOwnSettings, repoTop, run } from "./helpers/command-line-run.js";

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
  it("are each ignored by git at its place in the clone, so one left there is never committed", () => {
    for (const file of CLONE_FILES) {
      const checked = spawnSync("git", ["check-ignore", "-q", file], {
        cwd: repoTop(),
      });
      assert.equal(checked.status, 0, file);
    }
  });

  it("are each named by the migrate program's help, with the folder of the user's own files it moves them to", async () => {
    const ended = await run(
      path.join(repoTop(), "bin/migrate-to-config-under-home-dir.js"),
      ["--help"],
    );
    assert.equal(ended.code, 0, ended.stderr);
    for (const file of CLONE_FILES) {
      assert.ok(ended.stdout.includes(file), file);
    }
    assert.ok(
      ended.stdout.includes(
        path.join(
          noOwnSettings().XDG_CONFIG_HOME,
          "pulsechain-validator-analytics",
        ),
      ),
      ended.stdout,
    );
    assert.ok(ended.stdout.includes(MIGRATE_COMMAND), ended.stdout);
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
      assert.ok(ended.stderr.includes(MIGRATE_COMMAND), ended.stderr);
    });

    it(`${start} answers --help all the same`, async () => {
      const ended = await run(
        path.join(repoTop(), start),
        ["--help"],
        undefined,
        withCloneFile(file),
      );
      assert.equal(ended.code, 0, ended.stderr);
      assert.match(ended.stdout, /^Usage: /);
    });
  }
});
