/**
 * Tests that hold the repo's tracked files to the owner's rules, by the
 * checks of crypto-price-fetchers, the owner's repo of code his projects
 * share (`crypto-price-fetchers/lib/repo-checks`): every EVM address in
 * EIP-55's form, every npm target named in `docs/project-commands.md`,
 * every test file and helper named in the docs, every link in the docs,
 * and every path in a code span that starts at the doc's own folder,
 * pointing at a file, folder or heading the repo keeps, and a
 * config-example.json beside every config.json, holding what a committed
 * config.json holds; and a README that fits the page npm's registry shows
 * for the package.
 * @module test/repo-checks.test
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  addressesNotInEip55,
  configExampleProblems,
  localReferencesMissing,
  npmTargetsMissingFromDocs,
  testFilesMissingFromDocs,
} from "crypto-price-fetchers/lib/repo-checks";

/** The repo's top folder. */
const REPO_TOP = fileURLToPath(new URL("..", import.meta.url));

/**
 * The characters of a package's README that npm's registry keeps, and
 * so shows on the package's page: the rest is cut off.
 */
const NPM_README_LIMIT = 65_536;

describe("the repo's tracked files", () => {
  it("write every EVM address in EIP-55's form", () => {
    assert.deepEqual(addressesNotInEip55(REPO_TOP), []);
  });

  it("name every npm target in docs/project-commands.md", () => {
    assert.deepEqual(
      npmTargetsMissingFromDocs(REPO_TOP, "docs/project-commands.md"),
      [],
    );
  });

  it("name every test file and test helper in docs/engineering.md or CLAUDE.md", () => {
    assert.deepEqual(
      testFilesMissingFromDocs(REPO_TOP, ["docs/engineering.md", "CLAUDE.md"]),
      [],
    );
  });

  it("point the docs' links, and the paths that start at a doc's own folder, only at files, folders and headings the repo keeps", () => {
    assert.deepEqual(localReferencesMissing(REPO_TOP), []);
  });

  it("commit no config.json, and ship a config-example.json beside each one the .gitignore names", () => {
    assert.deepEqual(configExampleProblems(REPO_TOP), []);
  });

  it("keep the README within what npm's registry keeps of it, so the package's page on npm shows the whole of it", () => {
    const bytes = fs.statSync(path.join(REPO_TOP, "README.md")).size;
    assert.ok(
      bytes <= NPM_README_LIMIT,
      `README.md is ${bytes} bytes, and npm's page shows only its first ${NPM_README_LIMIT} characters`,
    );
  });
});
