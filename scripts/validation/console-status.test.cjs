'use strict';
const assert = require('node:assert/strict');
const { test } = require('node:test');
const { spawnSync } = require('node:child_process');
const { formatStatus, supportsColour } = require('./console-status.cjs');
const green = '\x1b[32m', red = '\x1b[31m', reset = '\x1b[0m';

test('status labels have distinct colours and reset immediately', () => {
    assert.equal(formatStatus('PASS: check', true), `${green}PASS${reset}: check`);
    assert.equal(formatStatus('FAIL check', true), `${red}FAIL${reset} check`);
    assert.equal(formatStatus('Summary: PASSED / FAILED', true), `Summary: ${green}PASSED${reset} / ${red}FAILED${reset}`);
    assert.equal(formatStatus('VALIDATION ERROR: details', true), `${red}VALIDATION ERROR${reset}: details`);
});
test('no colour for redirected streams, NO_COLOR, JSON, or ordinary messages', () => {
    assert.equal(supportsColour({ isTTY: false }, {}), false);
    assert.equal(supportsColour({ isTTY: true }, { NO_COLOR: '' }), false);
    assert.equal(supportsColour({ isTTY: true }, { TERM: 'dumb' }), false);
    assert.equal(supportsColour({ isTTY: true }, {}), true);
    assert.equal(formatStatus('PASS check', false), 'PASS check');
    for (const value of ['{"status":"FAIL"}', '["PASS"]', 'passing ordinary messages']) {
        assert.equal(formatStatus(value, true), value);
    }
});
function run(code, tty, noColour = false) {
    const env = { ...process.env, TERM: 'xterm' };
    delete env.NO_COLOR;
    delete env.FORCE_COLOR;
    if (noColour) env.NO_COLOR = '1';
    const setup = tty ? "Object.defineProperty(process.stdout,'isTTY',{value:true});Object.defineProperty(process.stderr,'isTTY',{value:true});" : '';
    return spawnSync(process.execPath, ['-e', setup + `require(${JSON.stringify(require.resolve('./console-status.cjs'))}).installValidationConsole('fixture.cjs');` + code], { encoding: 'utf8', env });
}
test('terminal success and explicit failures preserve exit codes', () => {
    const success = run("console.log('PASS individual');", true);
    assert.equal(success.status, 0);
    assert.ok(success.stdout.includes(`${green}PASS${reset} individual`));
    assert.ok(success.stdout.includes(`${green}PASS${reset} fixture.cjs (exit 0)`));
    const failure = run("console.error('FAIL individual');process.exitCode=7;", true);
    assert.equal(failure.status, 7);
    assert.ok(failure.stderr.includes(`${red}FAIL${reset} individual`));
    assert.ok(failure.stderr.includes(`${red}FAIL${reset} fixture.cjs (exit 7)`));
});
test('uncaught assertions retain their stack, nonzero exit and red summary', () => {
    const result = run("require('node:assert/strict').equal(1,2);", true);
    assert.equal(result.status, 1);
    assert.ok(result.stderr.includes('AssertionError'));
    assert.ok(result.stderr.includes(`${red}FAIL${reset} fixture.cjs (exit 1)`));
});
test('piped or opted-out output remains byte-for-byte plain', () => {
    for (const [tty, noColour] of [[false, false], [true, true]]) {
        const result = run("console.log('PASS one');console.error('FAIL two');console.log(JSON.stringify({status:'PASS'}));process.exitCode=3;", tty, noColour);
        assert.equal(result.status, 3);
        assert.equal(result.stdout, 'PASS one\n{"status":"PASS"}\n');
        assert.equal(result.stderr, 'FAIL two\n');
    }
});
