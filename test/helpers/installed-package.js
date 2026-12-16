/**
 * The check of an installed package that the system test of the package
 * makes in a container of LXD (`test/system/lxd-package.test.js`), and
 * that the gate's test of the package makes of the repo itself, linked as
 * a package of another project (`test/npm-package.test.js`): a program
 * that imports each module the package exports, by the package's name,
 * and uses each with no request outside the computer, and what it prints
 * when each imports and works.
 * @module test/helpers/installed-package
 *
 * The program and its output are built from the installed package's own
 * package.json and shipped settings, so a version npm's registry gives is
 * held to what it ships itself, never to the working copy's next version.
 */

/** Withdrawal credentials of the 0x01 kind, which name the address 0xcc…cc. */
const CREDENTIALS = `0x01${"0".repeat(22)}${"cc".repeat(20)}`;

/** That address, in EIP-55's mixed case, as the address lookup writes it. */
const ADDRESS = "0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC";

/** 2026-01-01 00:00:00 in New York, 05:00:00 UTC, in seconds since 1970. */
const NEW_YORK_NEW_YEAR = Date.UTC(2026, 0, 1, 5) / 1000;

/**
 * The subpaths of the modules an installed package exports, as its own
 * package.json's `exports` names them, without `package.json`.
 *
 * @param {{exports: Object<string, string>}} manifest - The installed package's package.json
 * @returns {string[]} Each subpath, such as `get-validator-payments/local-time`
 */
export function exportedSubpaths(manifest) {
  return Object.keys(manifest.exports)
    .filter((key) => key !== "./package.json")
    .map((key) => key.slice(2));
}

/**
 * A program, for `node --input-type=module --eval`, that imports each
 * module the installed package exports, by the package's name, and uses
 * each with no request outside the computer: the address withdrawal
 * credentials name, the moment New York's clocks show the first second of
 * 2026, and the beacon api of the payments calculator's shipped settings,
 * which it reads beside its code when the folder of the user's own files,
 * in the home folder, holds no config.json. It prints how many modules
 * gave names, and the three.
 *
 * @param {string} packageName - The package's name, which the program imports its modules by
 * @param {string[]} subpaths - The subpaths of the modules the installed package exports
 * @returns {string} The program
 */
export function importingProgram(packageName, subpaths) {
  return [
    `const subpaths = ${JSON.stringify(subpaths)};`,
    `const modules = await Promise.all(subpaths.map((subpath) => import("${packageName}/" + subpath)));`,
    "const named = modules.filter((module) => Object.keys(module).length > 0);",
    'const { executionAddressOf } = modules[subpaths.indexOf("fetch-execution-address/execution-address")];',
    'const { readConfig } = modules[subpaths.indexOf("get-validator-payments/fetch-validator-payments")];',
    'const { momentsAt, wallClockSeconds } = modules[subpaths.indexOf("get-validator-payments/local-time")];',
    'const moments = momentsAt(wallClockSeconds("2026-01-01 00:00:00"), "America/New_York");',
    `console.log(named.length, executionAddressOf("${CREDENTIALS}"), moments.join(","), readConfig().beacon_url);`,
  ].join(" ");
}

/**
 * What `importingProgram` prints when every module of the installed
 * package imports and works.
 *
 * @param {number} modules - How many modules the installed package exports
 * @param {string} beaconUrl - The beacon api of the payments calculator's settings that the installed package ships
 * @returns {string} Its output
 */
export function importedOutput(modules, beaconUrl) {
  return `${modules} ${ADDRESS} ${NEW_YORK_NEW_YEAR} ${beaconUrl}\n`;
}
