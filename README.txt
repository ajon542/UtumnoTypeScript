M2.26.1 timing audit correction

Only scripts/audit-simulation-parity.cjs changes.
The previous static check falsely rejected any ai.update call. The revised check looks for frame deltas, regen clamp, combat cooldown, input timer and 500ms accumulator.
No gameplay or simulator files are modified. Static audit pass is NOT complete browser parity certification.

Run: npm run validate:parity
