'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { loadBoardFromDir } = require('./boards');

function resolveNpmCommand() {
  // On POSIX, `npm` is a real script with a shebang — exec it directly, no
  // shell needed. On Windows, `npm.cmd` is a batch file: Windows can't
  // CreateProcess a .cmd directly, and running it via `shell: true` would
  // pass an untrusted `spec` argument through cmd.exe unescaped (Node's
  // DEP0190). Instead, invoke npm's own JS entrypoint with `node` directly
  // — a real executable, argv passed as an array, no shell involved at all.
  if (process.platform !== 'win32') {
    return { command: 'npm', prefixArgs: [] };
  }
  const npmCliJs = path.join(path.dirname(process.execPath), 'node_modules', 'npm', 'bin', 'npm-cli.js');
  if (!fs.existsSync(npmCliJs)) {
    throw new Error(
      `Could not find npm's CLI entrypoint next to ${process.execPath}. Reinstall Node.js (which bundles npm) to use "council install".`
    );
  }
  return { command: process.execPath, prefixArgs: [npmCliJs] };
}

function packToTemp(spec) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'council-plugin-'));
  const { command, prefixArgs } = resolveNpmCommand();
  const out = execFileSync(command, [...prefixArgs, 'pack', spec, '--pack-destination', tmp, '--json'], {
    encoding: 'utf8',
  });
  const [{ filename, name, version }] = JSON.parse(out);
  return { tarballPath: path.join(tmp, filename), tmp, name, version };
}

let cachedIsGnuTar;

function isGnuTar() {
  // --force-local (needed so GNU tar doesn't mistake a Windows drive letter
  // like "C:\..." for a remote "host:path" spec) is a GNU-tar-only flag —
  // BSD tar (macOS's default, and some minimal Linux images) rejects it
  // outright. Detect the actual implementation rather than guessing from
  // the platform, since Windows can have either (Git for Windows bundles
  // GNU tar; System32\tar.exe is BSD tar).
  if (cachedIsGnuTar === undefined) {
    try {
      cachedIsGnuTar = /GNU tar/i.test(execFileSync('tar', ['--version'], { encoding: 'utf8' }));
    } catch {
      cachedIsGnuTar = false;
    }
  }
  return cachedIsGnuTar;
}

function extractTarball(tarballPath, destDir) {
  fs.mkdirSync(destDir, { recursive: true });
  const args = isGnuTar() ? ['--force-local', '-xzf', tarballPath, '-C', destDir] : ['-xzf', tarballPath, '-C', destDir];
  execFileSync('tar', args, { encoding: 'utf8' });
  return destDir;
}

function findPackageRoot(extractedDir) {
  const npmRoot = path.join(extractedDir, 'package');
  return fs.existsSync(npmRoot) ? npmRoot : extractedDir;
}

function resolveBoardDirs(packageRoot) {
  const boardsDir = path.join(packageRoot, 'boards');
  if (fs.existsSync(boardsDir)) {
    return fs
      .readdirSync(boardsDir)
      .filter((name) => fs.statSync(path.join(boardsDir, name)).isDirectory())
      .map((name) => path.join(boardsDir, name));
  }
  if (fs.existsSync(path.join(packageRoot, 'meta.json'))) {
    return [packageRoot];
  }
  return [];
}

function fetchExternalBoards(spec) {
  const { tarballPath, tmp, name, version } = packToTemp(spec);
  const extractDir = path.join(tmp, 'extracted');
  extractTarball(tarballPath, extractDir);
  const packageRoot = findPackageRoot(extractDir);
  const boardDirs = resolveBoardDirs(packageRoot);
  if (boardDirs.length === 0) {
    throw new Error(
      `No boards found in "${spec}" — expected a boards/<slug>/ folder (with meta.json and body.md) or a meta.json at the package root.`
    );
  }
  const boards = boardDirs.map((dir) => loadBoardFromDir(dir));
  return { boards, packageName: name, packageVersion: version, cleanupDir: tmp };
}

module.exports = { fetchExternalBoards };
