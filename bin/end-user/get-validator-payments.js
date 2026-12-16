#!/usr/bin/env node
/**
 * The payments calculator's command line: the command
 * `get-validator-payments`, which the package installs, or
 * `node bin/end-user/get-validator-payments.js` in a clone.
 * @module bin/end-user/get-validator-payments
 *
 * What: works out the PLS paid to the validators named over a period of
 * time, by address, with the settings of the user's `config.json` in the
 * folder of the user's own files (`lib/own-folder.js`), whichever folder
 * it runs in; `--help` gives its options, examples and exit codes.
 *
 * How: loads `get-validator-payments/index.js`, the tool's package, which
 * sets the run to end quietly when the program reading its output stops
 * reading, then runs it with this process's arguments. This file imports
 * nothing else, so the packages `npm ci` installs in the tool's folder are
 * all it needs; the package's own imports resolve from them.
 */

import "../../get-validator-payments/index.js";
