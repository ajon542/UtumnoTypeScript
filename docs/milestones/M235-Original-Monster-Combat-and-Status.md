# M2.35 — Original monster combat and status effects (playtest)

## Source provenance
Original Utumno v1.0a6 `dat/r_info.txt` (Matt Craighead): first 13 early monster definitions, all their `B:` melee blows and `I:` speed fields. Source monster names, blow methods/effects and dice are transcribed into `MonsterConfig.ts`. This patch does not copy executable source or art.

## Gameplay changes
- All source melee blows for the 13 existing original-mode monsters now execute sequentially, rather than only the first blow.
- Floating eye `GAZE:PARALYZE` now works when adjacent even though the eye is immobile.
- Giant white rat's `BITE:POISON:1d3` inflicts timed poison.
- Shared `Player` status durations and poison tick advance through the existing `updateRegeneration` clock in both browser and simulator.
- Paralysis blocks player movement and combat inputs; the bot waits during paralysis instead of making impossible moves.
- A compact HUD indicator shows active statuses and remaining seconds.
- The existing temporary rat sprites and small, crisp monster name labels remain untouched.
- Existing original-mode opt-in (`?originalMonsters=1`, `--original-monsters 1`) remains mandatory; baseline mode is unchanged.

## Explicit adaptations / NOT YET exact original
- Every original blow currently uses a 75% independent hit chance. The original's accuracy, AC, attack method and energy system are more involved.
- Poison lasts 6 seconds, ticking for 1 raw HP per second; paralysis lasts 1.2 seconds. These are **playtest durations**, not verified original values.
- Speed is approximated by action interval based on the source speed field, not the original energy accumulator.
- No poison resistance, status cures, blindness, confusion, monster multiplication, reproduction, spellcasting or original rarity weights yet.
- HUD status text is a temporary indicator.

## Validate
`npm run typecheck` and `npm test` and `npm run validate:full`. Full validation runs in baseline mode; new tests cover the original-mode effects. For manual play use `?originalMonsters=1`. For simulation use `--original-monsters 1` and **do not compare exact event logs with M2.34** because gameplay intentionally changed.

## Safety
Original monster combat now has substantially more attacks. If it is too punishing, we should tune the explicit adaptations using source references and playtest data, not change source dice without reason.
