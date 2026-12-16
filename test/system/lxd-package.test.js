/**
 * The system test of the package, which runs only when asked, with
 * `npm run test:lxd`, and never in the gate: on a fresh Ubuntu in a
 * container of LXD, the gate passes in a copy of the repo after its three
 * installs; the package npm packs installs as a dependency of another
 * project, by the steps of `docs/run-programmatically.md`'s Install, every
 * package from npm's registry, none with an install script waiting on its
 * review and none `npm audit` reports at high severity, and each module it
 * exports imports there, and works, with no request outside the container;
 * and it installs with `npm install --global`, which puts its commands on
 * the path, each of which answers `--help` and reads the user's files in
 * `~/.config/pulsechain-validator-analytics/`. In a second fresh container,
 * the version npm's registry gives as `latest` installs by
 * `npm install pulsechain-validator-analytics` in a new project, and by
 * `npm install --global pulsechain-validator-analytics`, and works there
 * as the archive did. npm is the major version CI installs.
 * @module test/system/lxd-package.test
 *
 * The steps are crypto-price-fetchers' system test's
 * (`crypto-price-fetchers/lib/lxd-system-test`), each in a system
 * container of LXD, never a virtual machine, which the test checks after
 * each launch. LXD runs on Linux alone,
 * for a user it lets run containers. Where it cannot run one, as on
 * macOS, on Windows and on CI's computers, the test prints a line that
 * says so and why, and is skipped. The test of the registry's version
 * prints a line and is skipped, too, while npm's registry has no version
 * of the package. Where the test runs, it takes what a fresh install
 * takes from outside the computer: Ubuntu's image, Node from nodejs.org
 * unless nvm has downloaded it, the packages from npm's registry, and
 * what the gate downloads. So it asks services outside the computer, as
 * no test of the gate does, and its limits are longer than the minute
 * each test of the gate has. `docs/publish-to-npm.md` says when it runs.
 */

import { after, before, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  GUEST_USER,
  asUser,
  copyRepo,
  installNode,
  launch,
  lxdNotice,
  lxdUnavailable,
  mustRun,
  newestNode,
  notFromTheRegistry,
  npmMajorOf,
  remove,
  writingFile,
} from "crypto-price-fetchers/lib/lxd-system-test";
import {
  exportedSubpaths,
  importedOutput,
  importingProgram,
} from "../helpers/installed-package.js";

/** The package's name on npm. */
const PACKAGE = "pulsechain-validator-analytics";

/** How long each step of setting a container up may take. */
const SET_UP_LIMIT_MS = 15 * 60_000;

/** How long the gate may take in the container, with the installs before it. */
const GATE_LIMIT_MS = 40 * 60_000;

/** How long an install of the package may take, with the checks after it. */
const INSTALL_LIMIT_MS = 15 * 60_000;

/** How long deleting a container may take. */
const REMOVE_LIMIT_MS = 2 * 60_000;

/** How long `npm view` may take to say whether npm's registry has the package. */
const VIEW_LIMIT_MS = 60_000;

/** The container's user's home. */
const HOME = GUEST_USER.home;

/** The copy of the repo in the container. */
const GUEST_REPO = `${HOME}/${PACKAGE}`;

/** The folder of the container that the package's archive is packed into. */
const GUEST_PACKS = `${HOME}/packs`;

/** The project of the container's user that installs the package. */
const GUEST_PROJECT = `${HOME}/project`;

/**
 * The folder of the user's own files in the container: in `~/.config`,
 * since the container's user's environment names no `XDG_CONFIG_HOME`.
 */
const GUEST_OWN_FOLDER = `${HOME}/.config/${PACKAGE}`;

/** A beacon api of the user's own, which no shipped setting names. */
const OWN_BEACON_URL = "http://localhost:5052";

/**
 * The repo's top folder here.
 *
 * @returns {string} Its path
 */
function repoTop() {
  return path.resolve(import.meta.dirname, "..", "..");
}

/**
 * A file of the repo's, as JSON.
 *
 * @param {string} file - The file, from the repo's top folder
 * @returns {object} What it holds
 */
function repoJson(file) {
  return JSON.parse(fs.readFileSync(path.join(repoTop(), file), "utf8"));
}

/**
 * The archive `npm pack` makes of the package, in the container.
 *
 * @returns {string} Its path
 */
function guestArchive() {
  const { name, version } = repoJson("package.json");
  return `${GUEST_PACKS}/${name}-${version}.tgz`;
}

/**
 * Runs a command in the container as its user, and throws when it fails.
 *
 * @param {string} container - The container
 * @param {string[]} command - The command and its arguments
 * @param {{cwd?: string, limitMs: number}} options - The folder it runs in, the user's home unless named, and how long it may take
 * @returns {Promise<string>} What it printed as its output
 */
function asTheUser(container, command, { cwd = HOME, limitMs }) {
  return mustRun(command.join(" "), "lxc", asUser(container, command, cwd), {
    limitMs,
  });
}

/**
 * Checks that an instance LXD launched is a system container, which
 * runs on this computer's Linux kernel, and not a virtual machine, which
 * boots a kernel of its own and which LXD also runs: the owner's rule for
 * the system test. LXD's api gives an instance's type as "container" or
 * "virtual-machine".
 *
 * @param {string} name - The instance
 * @param {number} limitMs - How long asking LXD may take
 * @returns {Promise<void>}
 */
async function assertSystemContainer(name, limitMs) {
  const instance = JSON.parse(
    await mustRun(
      "Reading the instance's type",
      "lxc",
      ["query", `/1.0/instances/${name}`],
      { limitMs },
    ),
  );
  assert.equal(
    instance.type,
    "container",
    `${name} is a ${instance.type}, where the system test runs only in a system container`,
  );
}

/**
 * Installs the package in the container's project by the steps of
 * `docs/run-programmatically.md`'s Install: makes the project's
 * package.json, and installs the package.
 *
 * @param {function(string[]): Promise<string>} user - Runs a command as the container's user, in the project
 * @param {string} spec - What npm installs: the package's archive, or its name
 * @returns {Promise<void>}
 */
async function installAsTheDocSays(user, spec) {
  await user(["npm", "init", "-y"]);
  await user(["npm", "install", spec]);
}

/**
 * Checks the commands an install with `npm install --global` gives, as
 * the installed package's own package.json names them: each, run by its
 * name from the user's home, answers `--help`; the address lookup reads
 * the user's config.json in the folder of the user's own files, whose
 * beacon api its help then shows as the default; and the key manager's
 * help names its own command, which runs in any folder, and the
 * config.json in that folder, never `npm run`; and the unlock script,
 * sourced by bash from the installed package's folder, where
 * `docs/engineering.md` says it is, answers `--help`.
 *
 * @param {function(string[]): Promise<string>} user - Runs a command as the container's user, in the user's home
 * @returns {Promise<void>}
 */
async function checkCommands(user) {
  const root = (await user(["npm", "root", "--global"])).trim();
  const { bin } = JSON.parse(
    await user(["cat", `${root}/${PACKAGE}/package.json`]),
  );
  for (const command of Object.keys(bin))
    assert.match(await user([command, "--help"]), /^Usage: /, command);
  const lookup = "fetch-execution-address";
  await user(
    writingFile(
      `${GUEST_OWN_FOLDER}/${lookup}/config.json`,
      JSON.stringify({ beacon_url: OWN_BEACON_URL }),
    ),
  );
  const lookupHelp = (await user([lookup, "--help"])).replace(/\s+/g, " ");
  assert.ok(lookupHelp.includes(`(default: "${OWN_BEACON_URL}")`), lookupHelp);
  const keys = `${PACKAGE}-api-keys`;
  const keysHelp = await user([keys, "--help"]);
  assert.ok(keysHelp.startsWith(`Usage: ${keys} `), keysHelp);
  assert.ok(keysHelp.includes(`${GUEST_OWN_FOLDER}/config.json`), keysHelp);
  assert.ok(!keysHelp.includes("npm run"), keysHelp);
  const unlock = `${root}/${PACKAGE}/bin/unlock-api-keys.sh`;
  const unlockHelp = await user(["bash", "-c", `source "${unlock}" --help`]);
  assert.match(unlockHelp, /^Usage: source /, unlock);
}

/**
 * Checks an install of the package in the container's project: every
 * package came from npm's registry, but the package's own archive when
 * it was installed from one; none has an install script waiting on its
 * review; `npm audit` reports none at high severity; and each module the
 * package exports, as its own package.json names them, imports and works,
 * with the beacon api of the settings it ships. So the version npm's
 * registry gives is held to what it ships itself, never to the working
 * copy, whose next version may export more or ship other settings.
 *
 * @param {function(string[]): Promise<string>} user - Runs a command as the container's user, in the project
 * @returns {Promise<void>}
 */
async function checkInstall(user) {
  const lock = JSON.parse(await user(["cat", "package-lock.json"]));
  const archived = `${PACKAGE} from file:`;
  assert.deepEqual(
    notFromTheRegistry(lock).filter((entry) => !entry.startsWith(archived)),
    [],
  );
  assert.match(
    await user(["npm", "install-scripts", "ls"]),
    /No packages with unreviewed install scripts\./,
  );
  await user(["npm", "audit", "--audit-level=high", "--omit=dev"]);
  const installed = async (file) =>
    JSON.parse(await user(["cat", `node_modules/${PACKAGE}/${file}`]));
  const subpaths = exportedSubpaths(await installed("package.json"));
  const { beacon_url: beaconUrl } = await installed(
    "get-validator-payments/config-example.json",
  );
  const imported = [
    "node",
    "--input-type=module",
    "--eval",
    importingProgram(PACKAGE, subpaths),
  ];
  assert.equal(
    await user(imported),
    importedOutput(subpaths.length, beaconUrl),
  );
}

/**
 * Why the test of the registry's version does not run: LXD cannot run a
 * container here, or npm's registry has no version of the package yet.
 * npm's registry is asked only when LXD can run a container. Any other
 * failure of `npm view` lets the test run, and fail on what it finds.
 *
 * @param {?string} unavailable - Why LXD cannot run a container here, or null when it can
 * @returns {?string} Why not, in a sentence, or null when it runs
 */
function registryTestSkipped(unavailable) {
  if (unavailable !== null) return unavailable;
  const view = spawnSync("npm", ["view", PACKAGE, "version"], {
    encoding: "utf8",
    timeout: VIEW_LIMIT_MS,
  });
  return view.status !== 0 && /\bE404\b/.test(view.stderr)
    ? `npm's registry has no version of ${PACKAGE} yet.`
    : null;
}

/** Why LXD cannot run a container here, or null when it can. */
const UNAVAILABLE = lxdUnavailable();

/** Why the test of the registry's version does not run, or null when it does. */
const REGISTRY_SKIPPED = registryTestSkipped(UNAVAILABLE);

if (UNAVAILABLE !== null) {
  console.log(lxdNotice(`The LXD test of ${PACKAGE}'s package`, UNAVAILABLE));
} else if (REGISTRY_SKIPPED !== null) {
  console.log(
    `The LXD test of the version npm's registry gives does not run: ${REGISTRY_SKIPPED} It runs once the owner has published the first version (docs/publish-to-npm.md).`,
  );
}

describe(
  "the package, on a fresh Ubuntu in a container of LXD",
  {
    skip: UNAVAILABLE ?? false,
  },
  () => {
    const container = `${PACKAGE}-test-${process.pid}`;

    before(
      async () => {
        const limitMs = SET_UP_LIMIT_MS;
        const user = (command, cwd) =>
          asTheUser(container, command, { cwd, limitMs });
        await launch(container, limitMs);
        await assertSystemContainer(container, limitMs);
        const version = await newestNode(process.versions.node.split(".")[0]);
        const npmMajor = npmMajorOf(repoTop());
        await installNode(container, { version, npmMajor, limitMs });
        const guestFolder = GUEST_REPO;
        await copyRepo(container, { repoTop: repoTop(), guestFolder, limitMs });
        await user(["mkdir", "-p", GUEST_PACKS]);
        const pack = [
          "npm",
          "pack",
          "--ignore-scripts",
          "--pack-destination",
          GUEST_PACKS,
        ];
        await user(pack, GUEST_REPO);
      },
      { timeout: 4 * SET_UP_LIMIT_MS },
    );

    after(() => remove(container), { timeout: REMOVE_LIMIT_MS });

    it(
      "passes the gate, npm run check, in a copy of the repo, after the installs of its three packages",
      { timeout: GATE_LIMIT_MS },
      async () => {
        const options = { cwd: GUEST_REPO, limitMs: GATE_LIMIT_MS };
        for (const install of [
          ["npm", "ci"],
          ["npm", "ci", "--prefix", "fetch-execution-address"],
          ["npm", "ci", "--prefix", "get-validator-payments"],
        ])
          await asTheUser(container, install, options);
        await asTheUser(container, ["npm", "run", "check"], options);
      },
    );

    it(
      "installs from the archive npm packs as a dependency of another project, by the doc's steps, every package from npm's registry, none with an install script waiting on its review and none npm audit reports at high severity, and each module it exports imports there and works",
      { timeout: INSTALL_LIMIT_MS },
      async () => {
        const options = { cwd: GUEST_PROJECT, limitMs: INSTALL_LIMIT_MS };
        const user = (command) => asTheUser(container, command, options);
        await asTheUser(container, ["mkdir", "-p", GUEST_PROJECT], {
          limitMs: INSTALL_LIMIT_MS,
        });
        await installAsTheDocSays(user, guestArchive());
        await checkInstall(user);
      },
    );

    it(
      "installs from the archive npm packs with npm install --global, which puts its commands on the path: each answers --help in any folder, the address lookup reads the user's config.json in ~/.config/pulsechain-validator-analytics/, and the key manager names its own command",
      { timeout: INSTALL_LIMIT_MS },
      async () => {
        const options = { limitMs: INSTALL_LIMIT_MS };
        const user = (command) => asTheUser(container, command, options);
        await user(["npm", "install", "--global", guestArchive()]);
        await checkCommands(user);
      },
    );
  },
);

describe(
  `the package npm's registry gives, installed by npm install ${PACKAGE} in a new project, on a fresh Ubuntu in a container of LXD`,
  {
    skip: REGISTRY_SKIPPED ?? false,
  },
  () => {
    const container = `${PACKAGE}-registry-test-${process.pid}`;

    before(
      async () => {
        const limitMs = SET_UP_LIMIT_MS;
        await launch(container, limitMs);
        await assertSystemContainer(container, limitMs);
        const version = await newestNode(process.versions.node.split(".")[0]);
        const npmMajor = npmMajorOf(repoTop());
        await installNode(container, { version, npmMajor, limitMs });
      },
      { timeout: 3 * SET_UP_LIMIT_MS },
    );

    after(() => remove(container), { timeout: REMOVE_LIMIT_MS });

    it(
      "installs the registry's latest version by the doc's steps, every package from npm's registry, none with an install script waiting on its review and none npm audit reports at high severity, and each module it exports imports there and works",
      { timeout: INSTALL_LIMIT_MS },
      async () => {
        const options = { cwd: GUEST_PROJECT, limitMs: INSTALL_LIMIT_MS };
        const user = (command) => asTheUser(container, command, options);
        await asTheUser(container, ["mkdir", "-p", GUEST_PROJECT], {
          limitMs: INSTALL_LIMIT_MS,
        });
        await installAsTheDocSays(user, PACKAGE);
        const latest = await user(["npm", "view", PACKAGE, "version"]);
        const installed = JSON.parse(
          await user(["cat", `node_modules/${PACKAGE}/package.json`]),
        ).version;
        assert.equal(installed, latest.trim());
        await checkInstall(user);
      },
    );

    it(
      "installs the registry's latest version with npm install --global, which puts its commands on the path, and they work as the archive's do",
      { timeout: INSTALL_LIMIT_MS },
      async () => {
        const options = { limitMs: INSTALL_LIMIT_MS };
        const user = (command) => asTheUser(container, command, options);
        await user(["npm", "install", "--global", PACKAGE]);
        await checkCommands(user);
      },
    );
  },
);
