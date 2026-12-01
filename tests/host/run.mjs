import { downloadAndUnzipVSCode, resolveCliArgsFromVSCodeExecutablePath, runTests } from '@vscode/test-electron';
import { execFileSync } from 'node:child_process';
import { mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const work = mkdtempSync(join(tmpdir(), 'kerfettle-host-'));
const executable = await downloadAndUnzipVSCode(process.env.VSCODE_TEST_VERSION || 'stable');
const [cli, ...args] = resolveCliArgsFromVSCodeExecutablePath(executable);
const profile = ['--user-data-dir', join(work, 'profile'), '--extensions-dir', join(work, 'extensions')];
execFileSync(cli, [...args, ...profile, '--install-extension', resolve('kerfettle-vscode.vsix')], { stdio: 'inherit' });
await runTests({
  vscodeExecutablePath: executable,
  extensionDevelopmentPath: resolve('tests/host/harness'),
  extensionTestsPath: resolve('tests/host/suite.js'),
  launchArgs: [...profile, '--disable-workspace-trust', resolve('tests/fixtures')]
});
