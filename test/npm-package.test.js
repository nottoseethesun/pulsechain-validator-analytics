/**
 * Tests of the package the repo publishes on npm,
 * `pulsechain-validator-analytics`: its fields; the modules it gives a
 * program, the address lookup's, the payments calculator's and the
 * reading of a date and time in a time zone, and no command, since the
 * tools run from a clone of the repo; and the files it ships, which are
 * those modules, every file of the repo's own they import, and the
 * shipped settings they read, each a file git keeps, so no file of the
 * owner's ever ships; and the check the system test makes of an installed
 * package (`helpers/installed-package.js`), made here of the repo itself,
 * linked as the package in a temp project's `node_modules`.
 * @module test/npm-package.test
 *
 * What ships is what `npm pack --dry-run` lists, read from the JSON it
 * prints: npm 12 prints an object of each package packed, by its name,
 * and npm 11 an array of them. `docs/publish-to-npm.md` gives the rules
 * these tests hold the package to.
 */

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { builtinModules } from "node:module";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import {
  exportedSubpaths,
  importedOutput,
  importingProgram,
} from "./helpers/installed-package.js";

/** The package's name on npm, the repo's own. */
const PACKAGE = "pulsechain-validator-analytics";

/** The modules the package gives, each by its path without `.js`. */
const MODULES = Object.freeze([
  "fetch-execution-address/execution-address",
  "get-validator-payments/fetch-validator-payments",
  "get-validator-payments/local-time",
]);

/** The shipped settings the modules read, beside their code. */
const SHIPPED_SETTINGS = Object.freeze([
  "fetch-execution-address/config-example.json",
  "get-validator-payments/config-example.json",
]);

/** The files npm ships with every package, whatever `files` names. */
const ALWAYS_SHIPPED = Object.freeze(["LICENSE", "README.md", "package.json"]);

/** The scripts npm runs as it installs or packs a package. */
const INSTALL_AND_PACK_SCRIPTS = Object.freeze([
  "preinstall",
  "install",
  "postinstall",
  "prepare",
  "prepack",
  "postpack",
]);

/**
 * The repo's top folder.
 *
 * @returns {string} Its path
 */
function repoTop() {
  return path.resolve(import.meta.dirname, "..");
}

/**
 * The repo's package.json.
 *
 * @returns {object} What it holds
 */
function manifest() {
  return JSON.parse(
    fs.readFileSync(path.join(repoTop(), "package.json"), "utf8"),
  );
}

/**
 * The files git keeps, from the repo's top folder.
 *
 * @returns {string[]} Their paths
 */
function keptFiles() {
  return execFileSync("git", ["ls-files", "-z"], {
    cwd: repoTop(),
    encoding: "utf8",
  })
    .split("\0")
    .filter((file) => file !== "");
}

/**
 * The paths of the files `npm pack --dry-run` lists for the package,
 * running none of its scripts.
 *
 * @returns {string[]} Each file's path, from the package's top folder
 */
function packedFiles() {
  const printed = JSON.parse(
    execFileSync("npm", ["pack", "--dry-run", "--json", "--ignore-scripts"], {
      cwd: repoTop(),
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    }),
  );
  const [packed] = Array.isArray(printed) ? printed : Object.values(printed);
  return packed.files.map((file) => file.path);
}

/**
 * What a file of JavaScript imports: each module it names in an import,
 * an `import()` or an export from another module.
 *
 * @param {string} text - The file's text
 * @returns {string[]} Each specifier, as written
 */
function importSpecifiers(text) {
  return [
    ...text.matchAll(/(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)"([^"]+)"/g),
  ].map((match) => match[1]);
}

/**
 * The packages a file of JavaScript imports, by name: each import from a
 * package, but Node's own modules and the repo's own files.
 *
 * @param {string} text - The file's text
 * @returns {string[]} The packages, such as `crypto-price-fetchers` or `@scope/name`
 */
function importedPackages(text) {
  return importSpecifiers(text)
    .filter((specifier) => !specifier.startsWith("."))
    .filter((specifier) => !specifier.startsWith("node:"))
    .filter((specifier) => !builtinModules.includes(specifier))
    .map((specifier) =>
      specifier
        .split("/")
        .slice(0, specifier.startsWith("@") ? 2 : 1)
        .join("/"),
    );
}

/**
 * The files of the repo's own that a file of JavaScript imports.
 *
 * @param {string} file - The file, from the repo's top folder
 * @returns {string[]} Each file it imports, from the repo's top folder
 */
function importedFiles(file) {
  const text = fs.readFileSync(path.join(repoTop(), file), "utf8");
  return importSpecifiers(text)
    .filter((specifier) => specifier.startsWith("."))
    .map((specifier) => path.posix.join(path.posix.dirname(file), specifier));
}

describe("the package on npm", () => {
  it("is public, named for the repo, which its repository field names on GitHub", () => {
    const named = manifest();
    assert.equal(named.name, PACKAGE);
    assert.equal(Object.hasOwn(named, "private"), false);
    assert.deepEqual(named.repository, {
      type: "git",
      url: `git+https://github.com/nottoseethesun/${PACKAGE}.git`,
    });
    assert.match(named.version, /^\d+\.\d+\.\d+$/);
  });

  it("gives no command, since the tools run from a clone of the repo, which keeps their settings", () => {
    const named = manifest();
    assert.equal(Object.hasOwn(named, "bin"), false);
    assert.equal(Object.hasOwn(named, "main"), false);
  });

  it("has no script npm runs as it installs or packs the package, so installing it runs none of its code: husky's hook is installed by prelint, in a working copy", () => {
    const { scripts } = manifest();
    for (const script of INSTALL_AND_PACK_SCRIPTS)
      assert.equal(Object.hasOwn(scripts, script), false, script);
    assert.equal(scripts.prelint, "husky");
  });

  it("gives a program the address lookup's module, the payments calculator's and the reading of a date and time in a time zone, each by its path, and package.json; the package's name imports the repo's own module", async () => {
    const { exports } = manifest();
    assert.deepEqual(
      Object.keys(exports).sort(),
      [...MODULES.map((name) => `./${name}`), "./package.json"].sort(),
    );
    assert.equal(exports["./package.json"], "./package.json");
    for (const name of MODULES) {
      assert.equal(exports[`./${name}`], `./${name}.js`);
      assert.equal(
        await import(`${PACKAGE}/${name}`),
        await import(pathToFileURL(path.join(repoTop(), `${name}.js`)).href),
        name,
      );
    }
  });

  it("ships the modules it gives, every file of the repo's own they import, the shipped settings they read, and nothing else: no tool, test, doc, workflow or file of the owner's", () => {
    const shipped = new Set([
      ...ALWAYS_SHIPPED,
      ...MODULES.map((name) => `${name}.js`),
      ...SHIPPED_SETTINGS,
    ]);
    assert.deepEqual(packedFiles().sort(), [...shipped].sort());
  });

  it("ships only files git keeps, so no file of the owner's, which git ignores, such as a config.json, can ship", () => {
    const kept = new Set(keptFiles());
    for (const file of packedFiles()) assert.ok(kept.has(file), file);
  });

  it("ships every file of the repo's own that the code it ships imports", () => {
    const files = packedFiles();
    for (const file of files.filter((name) => name.endsWith(".js")))
      for (const imported of importedFiles(file))
        assert.ok(
          files.includes(imported),
          `${file} imports ${imported}, which the package does not ship`,
        );
  });

  it("imports, in the code it ships, no package but those its dependencies name, since npm installs no development package for those who install it", () => {
    const { dependencies } = manifest();
    for (const file of packedFiles().filter((name) => name.endsWith(".js"))) {
      const text = fs.readFileSync(path.join(repoTop(), file), "utf8");
      for (const name of importedPackages(text))
        assert.ok(
          Object.hasOwn(dependencies, name),
          `${file} imports ${name}, which the dependencies do not name`,
        );
    }
  });

  it("passes, linked as the package in another project's node_modules, the check the system test makes of an installed package: each module it exports imports by the package's name and works, with the beacon api of the settings it ships", () => {
    const project = fs.mkdtempSync(path.join(os.tmpdir(), "pva-package-"));
    try {
      fs.mkdirSync(path.join(project, "node_modules"));
      fs.symlinkSync(
        repoTop(),
        path.join(project, "node_modules", PACKAGE),
        "dir",
      );
      const subpaths = exportedSubpaths(manifest());
      const { beacon_url: beaconUrl } = JSON.parse(
        fs.readFileSync(
          path.join(repoTop(), "get-validator-payments", "config-example.json"),
          "utf8",
        ),
      );
      const printed = execFileSync(
        process.execPath,
        ["--input-type=module", "--eval", importingProgram(PACKAGE, subpaths)],
        { cwd: project, encoding: "utf8" },
      );
      assert.equal(printed, importedOutput(MODULES.length, beaconUrl));
    } finally {
      fs.rmSync(project, { recursive: true, force: true });
    }
  });

  it("finds the packages and the repo's own files a file imports, and leaves out Node's modules", () => {
    const text = [
      'import fs from "node:fs";',
      'import path from "path";',
      'import { eip55 } from "crypto-price-fetchers/lib/repo-checks";',
      'import { decimalFromRaw } from "crypto-price-fetchers/summ-csv";',
      'import { parse } from "@scope/name/part";',
      'import { timeZoneNamed } from "./local-time.js";',
      'export { momentsAt } from "./local-time.js";',
      'const lazy = await import("commander");',
      'import "./side-effect.js";',
    ].join("\n");
    assert.deepEqual(importedPackages(text), [
      "crypto-price-fetchers",
      "crypto-price-fetchers",
      "@scope/name",
      "commander",
    ]);
    assert.deepEqual(
      importSpecifiers(text).filter((specifier) => specifier.startsWith(".")),
      ["./local-time.js", "./local-time.js", "./side-effect.js"],
    );
  });
});
