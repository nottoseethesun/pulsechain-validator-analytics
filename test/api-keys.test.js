/**
 * Tests of how pulsechain-validator-analytics keeps api keys:
 * crypto-price-fetchers' key store, with the keys its tools send listed in
 * its top `config-example.json`, which the owner's `config.json` may
 * replace, its key manager, and its copy of `bin/unlock-api-keys.sh`. No
 * test reads the owner's `config.json`: each names, in
 * `PROJECT_CONFIG_FILE_PATH`, a settings file no test writes, or hands the
 * manager, in `XDG_CONFIG_HOME`, a folder of the user's own files of the
 * test's own.
 * @module test/api-keys.test
 *
 * The manager runs with a key file of its own in a temp folder, removed
 * afterwards, and no `API_KEYS_PASSWORD` but a stand-in's, which unlocks
 * no key.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { readNeededKeys, SERVICES } from "crypto-price-fetchers/api-key-store";
import { cloneFilesHidden } from "./helpers/command-line-run.js";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

describe("the api keys", () => {
  it("are none today, as config-example.json lists them: the beacon api and the rpc endpoint take no key", () => {
    assert.deepEqual(
      readNeededKeys(REPO_TOP, SERVICES, {
        PROJECT_CONFIG_FILE_PATH: path.join(os.tmpdir(), "no-such-config.json"),
      }),
      [],
    );
  });

  it("are unlocked by a copy of crypto-price-fetchers' bin/unlock-api-keys.sh", () => {
    const store = fileURLToPath(
      import.meta.resolve("crypto-price-fetchers/api-key-store"),
    );
    const theirs = path.join(
      path.dirname(store),
      "..",
      "bin",
      "unlock-api-keys.sh",
    );
    assert.equal(
      fs.readFileSync(path.join(REPO_TOP, "bin", "unlock-api-keys.sh"), "utf8"),
      fs.readFileSync(theirs, "utf8"),
    );
  });

  it("are listed by the key manager, npm run api-keys, which says none is needed", () => {
    const folder = fs.mkdtempSync(
      path.join(os.tmpdir(), "pulsechain-validator-analytics-test-api-keys-"),
    );
    try {
      const env = {
        ...process.env,
        ...cloneFilesHidden(),
        API_KEYS_FILE_PATH: path.join(folder, "api-keys.json"),
        PROJECT_CONFIG_FILE_PATH: path.join(folder, "config.json"),
      };
      delete env.API_KEYS_PASSWORD;
      const ended = spawnSync(
        process.execPath,
        [path.join(REPO_TOP, "bin", "end-user", "manage-api-keys.js")],
        { env, input: "", encoding: "utf8", timeout: 15000 },
      );
      assert.equal(ended.status, 0, ended.stderr);
      assert.equal(
        ended.stdout,
        "The project's apiKeys lists no service, so it keeps no api key.\n",
      );
      assert.deepEqual(fs.readdirSync(folder), []);
    } finally {
      fs.rmSync(folder, { recursive: true, force: true });
    }
  });

  it("are kept, with the config.json that lists their services, in the folder of the user's own files, pulsechain-validator-analytics in the folder XDG_CONFIG_HOME names, which an update of the installed package leaves as it is", () => {
    const folder = fs.mkdtempSync(
      path.join(os.tmpdir(), "pulsechain-validator-analytics-test-own-keys-"),
    );
    try {
      const own = path.join(folder, "pulsechain-validator-analytics");
      const env = {
        ...process.env,
        ...cloneFilesHidden(),
        XDG_CONFIG_HOME: folder,
      };
      delete env.API_KEYS_FILE_PATH;
      delete env.PROJECT_CONFIG_FILE_PATH;
      const manager = path.join(
        REPO_TOP,
        "bin",
        "end-user",
        "manage-api-keys.js",
      );
      const checked = spawnSync(process.execPath, [manager, "check-password"], {
        env: { ...env, API_KEYS_PASSWORD: "a-stand-in-password" },
        input: "",
        encoding: "utf8",
        timeout: 15000,
      });
      assert.equal(checked.status, 0, checked.stderr);
      assert.equal(
        checked.stdout,
        `No api key is saved in ${path.join(own, "api-keys.json")} yet; npm run api-keys saves them with this password.\n`,
      );
      fs.mkdirSync(own);
      fs.writeFileSync(
        path.join(own, "config.json"),
        '{ "apiKeys": ["no-such-service"] }',
      );
      delete env.API_KEYS_PASSWORD;
      const listed = spawnSync(process.execPath, [manager], {
        env,
        input: "",
        encoding: "utf8",
        timeout: 15000,
      });
      assert.equal(listed.status, 1);
      assert.ok(
        listed.stderr.startsWith(
          `${path.join(own, "config.json")} → apiKeys[0] must be a service the key store knows`,
        ),
        listed.stderr,
      );
      assert.deepEqual(fs.readdirSync(own), ["config.json"]);
    } finally {
      fs.rmSync(folder, { recursive: true, force: true });
    }
  });
});
