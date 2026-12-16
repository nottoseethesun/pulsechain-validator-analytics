# Validator Payments Calculator

Works out how much PLS was paid to the PulseChain validators named, over a
period of time, by address. A validator is paid in two ways: withdrawals from
its balance on the consensus layer, and the tips of the blocks it
proposes, on the execution layer. The calculator counts both, leaving out
the stake a validator's full exit returns, which is a deposit, not a
payment.

IMPORTANT: Use at your own risk as defined in the included file, `../LICENSE`.

## Run

```bash
get-validator-payments --ids=<public-key>,12345 --start="2026-01-01 00:00:00" --end="2026-12-31 23:59:59"
```

Run in any folder, where the package is installed with
`npm install --global pulsechain-validator-analytics` (npm is Node's
package manager), this prints what two validators, one by its public key
and one by its index, were paid in 2026, by address: from the first
second of 1 January to the last second of 31 December, both counted, in
your computer's time zone, as the settings ship. The repo's README gives the commands for a whole tax
year ([Count a Tax Year](../README.md#count-a-tax-year)), and says how
`--start` and `--end` are written, which time zone they are read in,
which blocks a period counts, what a run counts before the period is
over, and what the JSON it prints last holds
([get-validator-payments.js](../README.md#get-validator-paymentsjs-1),
under Run). The tool runs on Node 24 or later, the program that runs
JavaScript outside a browser. In a clone of the repo, install its
packages with `npm ci` here, then run the same command line through its
start file, from the repo's top folder:

```bash
node bin/end-user/get-validator-payments.js --ids=<public-key>,12345 --start="2026-01-01 00:00:00" --end="2026-12-31 23:59:59"
```

### Usage of get-validator-payments.js

In a clone, `npm start -- <options>` here runs the same command line.
`--help` lists the options, with examples of its common uses and its
exit codes. For details, see the file header doc in `index.js`.

What one validator was paid on one day, in UTC:

```bash
get-validator-payments --ids 12345 --start "2026-11-20 00:00:00" --end "2026-11-20 23:59:59" --tz UTC
```

The same day, in a clone, through npm, from this folder:

```bash
npm start -- --ids 12345 --start "2026-11-20 00:00:00" --end "2026-11-20 23:59:59" --tz UTC
```

## Config

The calculator's settings are the beacon api, through which a
consensus-layer node answers, and the rpc endpoint, through which an
execution-layer node answers, that it asks, the seconds per slot, how
many slots it asks at once, and the time zone it reads `--start` and
`--end` in when `--tz` is not given, among others. The file header of
`fetch-validator-payments.js` describes them. Their shipped defaults are
in `config-example.json`, in this folder, which holds every setting. A
setting in your `config.json`, in `get-validator-payments/` in the folder
of your own files, `~/.config/pulsechain-validator-analytics/` unless you
set `XDG_CONFIG_HOME` (the repo's README, under
[Configure](../README.md#configure)), takes the place of the same one
there. Each file is checked against its JSON Schema,
`SETTINGS_SCHEMA` in `fetch-validator-payments.js`, before the calculator
takes a setting: a key the schema does not name, such as a misspelled one,
a value of the wrong kind, or a setting the shipped defaults leave out
stops the run, with every problem listed. The parent folder's README lists
other public rpc endpoints.
