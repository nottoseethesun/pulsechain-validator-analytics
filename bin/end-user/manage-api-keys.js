#!/usr/bin/env node
/**
 * The api key manager of pulsechain-validator-analytics: the command
 * `pulsechain-validator-analytics-api-keys`, which the package installs,
 * or `npm run api-keys` in a clone.
 * @module bin/end-user/manage-api-keys
 *
 * What: lists the api keys of the services the project's `config.json`
 * names under `apiKeys`, each saved or not, never showing their
 * characters, and asks for each one not saved, keeping it encrypted in
 * `api-keys.json`. The tools ask no service that takes a key today, so the
 * list is empty; a service added to it is then asked for. `set <service>`
 * replaces one, and `check-password` is what `bin/unlock-api-keys.sh`
 * runs; `--help` gives the rest.
 *
 * How: the manager is crypto-price-fetchers' (`api-key-store`), run with
 * the repo's top folder, two above this one, as the project's top folder,
 * which holds the shipped `config-example.json`. The owner's `config.json`
 * and `api-keys.json` are in the folder of the user's own files, in the
 * home folder (`../../lib/own-folder.js`), which an update of the
 * installed package leaves as it is. Its help and messages name the
 * package's command where the package is installed, and `npm run
 * api-keys` in a clone.
 */

import { fileURLToPath } from "node:url";
import { runKeyManager } from "crypto-price-fetchers/api-key-store";
import { endQuietlyWhenOutputCloses } from "crypto-price-fetchers/lib/closed-output";
import { settingsFolder } from "crypto-price-fetchers/lib/home-folders";
import { ownFolder } from "../../lib/own-folder.js";

endQuietlyWhenOutputCloses();

process.exitCode = await runKeyManager(process.argv, {
  projectTop: fileURLToPath(new URL("../..", import.meta.url)),
  ownFolder: ownFolder(settingsFolder),
  command: "pulsechain-validator-analytics-api-keys",
});
