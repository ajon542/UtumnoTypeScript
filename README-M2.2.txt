UTUMNO BALANCE LAB M2.2 — FIRST GAMEPLAY PARITY GATE

This is a deliberately conservative, read-only verification patch.
It does NOT change game mechanics or claim the bot is faithful yet.

INSTALL (PowerShell from project root):
  Expand-Archive -Path "$env:USERPROFILE\Downloads\Utumno-Balance-Lab-M2.2-Parity-Audit.zip" -DestinationPath "." -Force

RUN:
  node scripts/audit-simulation-parity.cjs

The command creates simulation-results/parity-audit.zip automatically.
Upload that ZIP to ChatGPT. A nonzero exit code is EXPECTED while known parity gaps remain.

This gate currently tests source-level fidelity, NOT full runtime parity.
After inspecting failures, the next implementation should refactor shared headless-safe
movement, combat, item pickup, and clock driving and add behavioral equivalence tests.
Do not use the current simulator to tune difficulty until those tests pass.
