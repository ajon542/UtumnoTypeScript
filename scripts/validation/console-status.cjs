'use strict';

const path = require('node:path');
const fs = require('node:fs');
const RESET = '\x1b[0m';
const GREEN = '\x1b[32m';
const RED = '\x1b[31m';

function supportsColour(stream, env = process.env) {
    // Keep redirected output, CI logs and machine-readable reports unchanged.
    return Boolean(stream.isTTY) && env.TERM !== 'dumb' && !('NO_COLOR' in env);
}

function formatStatus(value, enabled) {
    if (!enabled || typeof value !== 'string' || /^\s*(?:\{|\[)/.test(value)) return value;
    return value.replace(/\b(PASS(?:ED)?|FAIL(?:ED)?|VALIDATION ERROR)\b/g,
        label => (label.startsWith('PASS') ? GREEN : RED) + label + RESET);
}

function installValidationConsole(filename) {
    // Only CLI validator entry points opt in; game and simulation modules do not.
    const stdout = supportsColour(process.stdout);
    const stderr = supportsColour(process.stderr);
    if (!stdout && !stderr) return;
    for (const [method, enabled] of [['log', stdout], ['info', stdout], ['warn', stderr], ['error', stderr]]) {
        if (!enabled) continue;
        const original = console[method].bind(console);
        console[method] = (...args) => {
            if (args.length) args[0] = formatStatus(args[0], true);
            original(...args);
        };
    }
    // The real exit code remains authoritative, including uncaught assertions.
    // Synchronous output is safe during process exit and bypasses quiet log mocks.
    process.once('exit', code => {
        const ok = code === 0;
        if (!(ok ? stdout : stderr)) return;
        const label = formatStatus(ok ? 'PASS' : 'FAIL', true);
        try {
            fs.writeSync(ok ? 1 : 2, `\n${label} ${path.basename(filename)} (exit ${code})\n`);
        } catch { /* A closed terminal must not change a validation result. */ }
    });
}

module.exports = { supportsColour, formatStatus, installValidationConsole };
