import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const rootDir = process.cwd();
const distDir = path.join(rootDir, 'dist');

if (!fs.existsSync(distDir)) {
  console.error('dist/ not found. Run `npm run build` first.');
  process.exit(1);
}

const runRoot = (args) => execFileSync('git', args, { cwd: rootDir, stdio: 'inherit' });
const worktreeDir = path.join(os.tmpdir(), `irl-exam-ghpages-${Date.now()}`);

function hasRemoteGhPages() {
  try {
    execFileSync('git', ['fetch', 'origin', 'gh-pages'], { cwd: rootDir, stdio: 'ignore' });
    execFileSync('git', ['rev-parse', '--verify', 'refs/remotes/origin/gh-pages'], {
      cwd: rootDir,
      stdio: 'ignore',
    });
    return true;
  } catch {
    return false;
  }
}

try {
  const incremental = hasRemoteGhPages();
  if (incremental) {
    runRoot(['worktree', 'add', '-B', 'gh-pages', worktreeDir, 'origin/gh-pages']);
    for (const entry of fs.readdirSync(worktreeDir)) {
      if (entry === '.git') continue;
      fs.rmSync(path.join(worktreeDir, entry), { recursive: true, force: true });
    }
  } else {
    try {
      execFileSync('git', ['branch', '-D', 'gh-pages'], { cwd: rootDir, stdio: 'ignore' });
    } catch {
      // ignore if local gh-pages branch does not exist
    }
    runRoot(['worktree', 'add', '--orphan', '-b', 'gh-pages', worktreeDir]);
  }

  for (const entry of fs.readdirSync(distDir)) {
    fs.cpSync(path.join(distDir, entry), path.join(worktreeDir, entry), { recursive: true });
  }

  const runWt = (args) => execFileSync('git', args, { cwd: worktreeDir, stdio: 'inherit' });
  runWt(['add', '-A']);
  const status = execFileSync('git', ['status', '--porcelain'], {
    cwd: worktreeDir,
    encoding: 'utf8',
  }).trim();

  if (!status) {
    console.log('No changes to deploy to gh-pages.');
  } else {
    runWt([
      'commit',
      '-m',
      `Deploy Interconnected RL Exam Studio (${new Date().toISOString().slice(0, 10)})`,
    ]);
    runWt(['push', '--progress', 'origin', 'gh-pages']);
    console.log('Successfully deployed dist/ to gh-pages.');
  }
} finally {
  try {
    execFileSync('git', ['worktree', 'remove', '--force', worktreeDir], {
      cwd: rootDir,
      stdio: 'ignore',
    });
  } catch {
    // ignore cleanup error
  }
  fs.rmSync(worktreeDir, { recursive: true, force: true });
}
