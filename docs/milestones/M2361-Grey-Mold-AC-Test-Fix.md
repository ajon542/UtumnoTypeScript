# M2.36.1 — Grey Mold AC test correction

Original `dat/r_info.txt` entry `I:110:1d2:2:1:0` gives AC 0. The prior test incorrectly expected AC 1. This patch changes only that test expectation; no gameplay code changes.
