#!/usr/bin/env python3
"""Check the documented level export contract and seeded generation behavior."""
import argparse
import json
import os
import sys
import subprocess
import tempfile
from pathlib import Path

from jsonschema import Draft202012Validator


def status_print(message, *, file=sys.stdout, **kwargs):
    colour = file.isatty() and 'NO_COLOR' not in os.environ and os.environ.get('TERM') != 'dumb'
    if colour and message.startswith(('PASS ', 'FAIL ')):
        label, rest = message.split(' ', 1)
        code = '32' if label == 'PASS' else '31'
        message = f'\x1b[{code}m{label}\x1b[0m {rest}'
    print(message, file=file, **kwargs)


SEEDS = [0, 17, 31, 223, 991, 86753, 1234567, 4294967295] + list(range(712301, 712313))
DEPTHS = list(range(1, 11))
SINGLE_LEVELS = [(0, 1), (86753, 7), (4294967295, 10)]
SCHEMA_PATH = Path(__file__).resolve().parents[2] / 'schemas' / 'level-export.schema.json'


def require(condition, message):
    if not condition:
        raise AssertionError(message)


def generate(root, destination, seeds, depths, validator):
    command = [
        'npm', 'run', 'simulate:levels', '--',
        '--seeds', ','.join(map(str, seeds)),
        '--depths', ','.join(map(str, depths)),
        '--out', str(destination),
    ]
    result = subprocess.run(
        command, cwd=root, text=True, capture_output=True, timeout=180
    )
    require(
        result.returncode == 0,
        f'Export failed: {command}\n{result.stdout}\n{result.stderr}',
    )

    document = json.loads(destination.read_text())
    error = next(validator.iter_errors(document), None)
    if error is not None:
        raise AssertionError(f'Export violates schema at {error.json_path}: {error.message}')
    levels = document['levels']
    indexed = {(level['seed'], level['depth']): level for level in levels}
    expected = {(seed, depth) for seed in seeds for depth in depths}
    require(
        set(indexed) == expected and len(levels) == len(expected),
        'Missing, duplicate or unexpected seed/depth pairs',
    )
    return indexed


def maximum_monster_depth(depth):
    # The original allocation algorithm permits up to two depth increases.
    for _ in range(2):
        depth += min(5, depth // 4 + 2)
    return min(127, depth)


def validate_stairs(level, rows, key):
    for direction, glyph in [('up', '<'), ('down', '>')]:
        actual = {
            (x, y)
            for y, row in enumerate(rows)
            for x, tile in enumerate(row)
            if tile == glyph
        }
        listed = [(point['x'], point['y']) for point in level['stairs'][direction]]
        require(
            actual == set(listed) and len(listed) == len(actual) and actual,
            f'{key}: incorrect {direction} stairs',
        )


def validate_positions(groups, rows, width, height, key):
    for group in groups:
        for entity in group:
            x, y = entity['x'], entity['y']
            valid = (
                type(x) is int and type(y) is int
                and 0 <= x < width and 0 <= y < height
            )
            require(valid, f'{key}: invalid entity coordinates {(x, y)}')
            require(rows[y][x] != '#', f'{key}: entity in wall at {(x, y)}')


def validate_monsters(level, key):
    monsters = level['monsters']
    require(monsters, f'{key}: no monsters')
    depth_limit = maximum_monster_depth(level['depth'])

    for monster in monsters:
        hp = monster['hp']
        max_hp = monster['maxHp']
        valid_health = (
            isinstance(hp, (int, float)) and isinstance(max_hp, (int, float))
            and 0 < hp <= max_hp
        )
        require(valid_health, f'{key}: invalid monster health')

        if level['mode'] == 'original':
            native_depth = monster['nativeDepth']
            require(
                isinstance(native_depth, int) and 0 < native_depth <= depth_limit,
                f'{key}: monster outside baseline depth limit: {monster}',
            )


def validate(level):
    key = (level['seed'], level['depth'])
    rows = level['tiles']
    width, height = level['width'], level['height']
    require(
        width > 0 and height > 0 and len(rows) == height
        and all(len(row) == width for row in rows),
        f'{key}: invalid tile dimensions',
    )
    require(level['rooms'], f'{key}: no rooms')

    player = level['playerSpawn']
    loot = level['groundItems']

    groups = ([player], level['monsters'], level['chests'], loot, level['traps'])
    validate_stairs(level, rows, key)
    validate_positions(groups, rows, width, height, key)
    validate_monsters(level, key)
    return len(level['monsters']), len(level['chests']), len(loot), len(level['traps'])


def compare(expected, actual, label):
    require(set(expected) == set(actual), f'{label}: different seed/depth keys')
    for key, level in expected.items():
        other = actual[key]
        if level != other:
            fields = [
                field for field in set(level) | set(other)
                if level.get(field) != other.get(field)
            ]
            raise AssertionError(f'{label}: {key} differs in {fields}')
    status_print(f'PASS {label}: {len(expected)} levels', flush=True)


def check_layout_variation(levels):
    for depth in DEPTHS:
        layouts = {tuple(levels[seed, depth]['tiles']) for seed in SEEDS}
        require(
            len(layouts) == len(SEEDS), f'Layout collision across seeds at depth {depth}'
        )
    for seed in SEEDS:
        layouts = {tuple(levels[seed, depth]['tiles']) for depth in DEPTHS}
        require(
            len(layouts) == len(DEPTHS), f'Layout collision across depths for seed {seed}'
        )
    status_print('PASS seed and depth layout variation', flush=True)


def check_snapshot_integrity(levels):
    totals = [0, 0, 0, 0]
    for level in levels.values():
        counts = validate(level)
        for index, count in enumerate(counts):
            totals[index] += count
    require(all(total > 0 for total in totals), f'Missing content across batch: {totals}')
    status_print(
        f'PASS snapshot integrity: {len(levels)} levels; monsters/chests/loot/traps={totals}',
        flush=True,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--root', type=Path, default=Path.cwd())
    args = parser.parse_args()

    schema = json.loads(SCHEMA_PATH.read_text())
    Draft202012Validator.check_schema(schema)
    validator = Draft202012Validator(schema)

    with tempfile.TemporaryDirectory(prefix='utumno-verifier-') as tmp:
        directory = Path(tmp)
        original = generate(args.root, directory / 'original.json', SEEDS, DEPTHS, validator)
        repeat = generate(args.root, directory / 'repeat.json', SEEDS, DEPTHS, validator)
        compare(original, repeat, 'cross-process reproducibility')

        reversed_batch = generate(
            args.root, directory / 'reversed.json', SEEDS[::-1], DEPTHS[::-1], validator
        )
        compare(original, reversed_batch, 'reversed batch order')

        singles = {}
        for seed, depth in SINGLE_LEVELS:
            output = directory / f'single-{seed}-{depth}.json'
            singles.update(generate(args.root, output, [seed], [depth], validator))
        compare({key: original[key] for key in singles}, singles, 'single versus batch generation')

        check_layout_variation(original)
        check_snapshot_integrity(original)

    status_print('PASS schema and headless generation checks. Runtime/F9 behavior is not verified by this script.')


if __name__ == '__main__':
    try:
        main()
    except Exception:
        if sys.stderr.isatty():
            status_print('FAIL seeded generation validation', file=sys.stderr, flush=True)
        raise
