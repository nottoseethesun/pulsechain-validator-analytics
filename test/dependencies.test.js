/**
 * Tests of how pulsechain-validator-analytics installs its dependencies,
 * at the top and in each tool's package: crypto-price-fetchers from npm,
 * by the same range of its versions in all three, as every other package,
 * and none from git or a url, which npm 12 refuses; no install script for
 * npm 12 to run or skip; and the repo's licence, named alike wherever it
 * is named.
 * @module test/dependencies.test
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/** The folders that hold a package.json and a lockfile of their own, from the repo's top folder. */
const PACKAGE_FOLDERS = Object.freeze([
  ".",
  "get-validator-payments",
  "fetch-execution-address",
]);

/**
 * Reads a JSON file of a package folder.
 *
 * @param {string} folder - The folder, from the repo's top folder
 * @param {string} name - The file's name, package.json or package-lock.json
 * @returns {Object} Its contents
 */
function readJson(folder, name) {
  return JSON.parse(fs.readFileSync(path.join(REPO_TOP, folder, name), "utf8"));
}

/**
 * The minor version of a 2.x version or a caret range of 2.x versions.
 *
 * @param {string} version - Such as "^2.2.0" or "2.2.0"
 * @returns {(number|null)} Its minor version, or null for any other version or range
 */
function minorOfTwo(version) {
  const match = /^\^?2\.(\d+)\.\d+$/.exec(version);
  return match === null ? null : Number(match[1]);
}

describe("crypto-price-fetchers", () => {
  it("is installed from npm by the same range of its versions at the top and by each tool's package: from 2.2.0, the first whose runners of actionlint and zizmor try each download three times, each on a connection of its own", () => {
    const range = readJson(".", "package.json").dependencies[
      "crypto-price-fetchers"
    ];
    assert.ok(range.startsWith("^"), `${range} is a caret range`);
    const minor = minorOfTwo(range);
    assert.ok(minor !== null && minor >= 2, `${range} is a range from 2.2.0`);
    for (const folder of PACKAGE_FOLDERS) {
      assert.equal(
        readJson(folder, "package.json").dependencies["crypto-price-fetchers"],
        range,
        folder,
      );
      const installed = readJson(folder, "package-lock.json").packages[
        "node_modules/crypto-price-fetchers"
      ].version;
      const installedMinor = minorOfTwo(installed);
      assert.ok(
        installedMinor !== null && installedMinor >= 2,
        `${folder} installs ${installed}`,
      );
    }
  });
});

describe("the dependencies", () => {
  it("each come from the npm registry, by a range of versions, and none from git or a url, which npm 12 refuses to install, in each package.json and each lockfile", () => {
    for (const folder of PACKAGE_FOLDERS) {
      const named = readJson(folder, "package.json");
      for (const group of ["dependencies", "devDependencies"]) {
        for (const [name, spec] of Object.entries(named[group] ?? {})) {
          assert.doesNotMatch(
            spec,
            /^(github:|gitlab:|bitbucket:|git\+|git:|git@|https?:|file:)|^[\w.-]+\/[\w.-]+/,
            `${folder}: ${group} → ${name} is ${spec}`,
          );
        }
      }
      const lock = readJson(folder, "package-lock.json");
      for (const [where, entry] of Object.entries(lock.packages)) {
        if (where === "" || entry.resolved === undefined) continue;
        assert.match(
          entry.resolved,
          /^https:\/\/registry\.npmjs\.org\//,
          `${folder}: ${where}`,
        );
      }
    }
  });

  it("have no install script, so npm 12 skips none and no package.json needs allowScripts", () => {
    for (const folder of PACKAGE_FOLDERS) {
      const lock = readJson(folder, "package-lock.json");
      for (const [where, entry] of Object.entries(lock.packages)) {
        assert.notEqual(
          entry.hasInstallScript,
          true,
          `${folder}: ${where} has an install script; allow or refuse it in allowScripts`,
        );
      }
      assert.equal(
        Object.hasOwn(readJson(folder, "package.json"), "allowScripts"),
        false,
        folder,
      );
    }
  });
});

describe("the repo's licence", () => {
  it("is the Apache License, version 2.0, in each package.json and in its lockfile's entry for the package, in the README and in LICENSE, which names the repo's contributors", () => {
    for (const folder of PACKAGE_FOLDERS) {
      assert.equal(
        readJson(folder, "package.json").license,
        "Apache-2.0",
        folder,
      );
      assert.equal(
        readJson(folder, "package-lock.json").packages[""].license,
        "Apache-2.0",
        folder,
      );
    }
    const readme = fs.readFileSync(path.join(REPO_TOP, "README.md"), "utf8");
    assert.match(
      readme,
      /\nLicensed under the Apache License, Version 2\.0\. See \[LICENSE\]\(LICENSE\)/,
    );
    const licence = fs.readFileSync(path.join(REPO_TOP, "LICENSE"), "utf8");
    assert.match(
      licence,
      /^\s*Apache License\n\s*Version 2\.0, January 2004\n/,
    );
    const { name } = readJson(".", "package.json");
    assert.equal(licence.includes(`Copyright 2025 ${name} Contributors`), true);
  });
});
