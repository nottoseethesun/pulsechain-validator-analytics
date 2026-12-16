/**
 * Tests of the folder of the user's own files (`lib/own-folder.js`): the
 * project's folder in the home folder, which crypto-price-fetchers'
 * `settingsFolder` gives, and each tool's config.json in a folder of the
 * tool's name there. Each test hands the functions an environment of its
 * own, so none reads this process's, and no folder is made.
 * @module test/own-folder.test
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import os from "node:os";
import path from "node:path";
import { settingsFolder } from "crypto-price-fetchers/lib/home-folders";
import { ownFolder, ownSettingsFile } from "../lib/own-folder.js";

describe("the folder of the user's own files", () => {
  it("is pulsechain-validator-analytics in the folder XDG_CONFIG_HOME names, when it names one by its full path", () => {
    assert.equal(
      ownFolder(settingsFolder, { XDG_CONFIG_HOME: "/srv/settings" }),
      path.join("/srv/settings", "pulsechain-validator-analytics"),
    );
  });

  it("is pulsechain-validator-analytics in ~/.config when XDG_CONFIG_HOME names no folder, or one by a relative path, which the XDG Base Directory Specification says to ignore", () => {
    const shipped = path.join(
      os.homedir(),
      ".config",
      "pulsechain-validator-analytics",
    );
    for (const environment of [{}, { XDG_CONFIG_HOME: "settings" }])
      assert.equal(ownFolder(settingsFolder, environment), shipped);
  });

  it("holds each tool's config.json in a folder of the tool's name", () => {
    const environment = { XDG_CONFIG_HOME: "/srv/settings" };
    for (const tool of ["fetch-execution-address", "get-validator-payments"])
      assert.equal(
        ownSettingsFile(tool, settingsFolder, environment),
        path.join(
          "/srv/settings",
          "pulsechain-validator-analytics",
          tool,
          "config.json",
        ),
      );
  });

  it("hands the settingsFolder it is given the project's name and the environment, and takes the folder it gives", () => {
    const asked = [];
    const given = (project, environment) => {
      asked.push([project, environment]);
      return "/given";
    };
    const environment = { XDG_CONFIG_HOME: "/elsewhere" };
    assert.equal(
      ownSettingsFile("get-validator-payments", given, environment),
      path.join("/given", "get-validator-payments", "config.json"),
    );
    assert.deepEqual(asked, [["pulsechain-validator-analytics", environment]]);
  });
});
