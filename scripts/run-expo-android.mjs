import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn, spawnSync } from 'node:child_process';

const args = process.argv.slice(2);
const homeDirectory = os.homedir();

const sdkCandidates = [
  process.env.ANDROID_HOME,
  process.env.ANDROID_SDK_ROOT,
  path.join(homeDirectory, 'Library', 'Android', 'sdk'),
  path.join(homeDirectory, 'Android', 'Sdk'),
].filter(Boolean);

function directoryExists(value) {
  try {
    return fs.statSync(value).isDirectory();
  } catch {
    return false;
  }
}

function findAndroidSdk() {
  return sdkCandidates.find(directoryExists) ?? null;
}

function formatPathEntries(value) {
  return value.filter(Boolean).join(path.delimiter);
}

function hasPortArg(values) {
  return values.some((value, index) => {
    if (value === '--port' || value === '-p') {
      return true;
    }

    if (index > 0 && (values[index - 1] === '--port' || values[index - 1] === '-p')) {
      return true;
    }

    return value.startsWith('--port=');
  });
}

function hasHostArg(values) {
  return values.some((value, index) => {
    if (value === '--localhost' || value === '--lan' || value === '--tunnel' || value === '--host') {
      return true;
    }

    if (index > 0 && values[index - 1] === '--host') {
      return true;
    }

    return value.startsWith('--host=');
  });
}

function isPortFree(port) {
  const result = spawnSync('lsof', ['-nP', `-iTCP:${port}`, '-sTCP:LISTEN'], {
    encoding: 'utf8',
  });

  if (result.error) {
    return true;
  }

  return result.status !== 0 || result.stdout.trim() === '';
}

function findAvailablePort(startPort) {
  for (let port = startPort; port < startPort + 20; port += 1) {
    const available = isPortFree(port);
    if (available) {
      return port;
    }
  }

  return startPort;
}

function hasAndroidEmulator() {
  const result = spawnSync('adb', ['devices'], {
    encoding: 'utf8',
  });

  if (result.error || result.status !== 0) {
    return false;
  }

  return result.stdout
    .split('\n')
    .some((line) => /^emulator-\d+\s+device$/.test(line.trim()));
}

function runAdbCommand(args) {
  return spawnSync('adb', args, {
    encoding: 'utf8',
    stdio: 'ignore',
  });
}

function printCheckReport(sdkPath) {
  const platformToolsPath = path.join(sdkPath, 'platform-tools');
  const emulatorPath = path.join(sdkPath, 'emulator');

  console.log(`ANDROID_HOME=${sdkPath}`);
  console.log(`ANDROID_SDK_ROOT=${sdkPath}`);
  console.log(`platform-tools=${directoryExists(platformToolsPath) ? platformToolsPath : 'missing'}`);
  console.log(`emulator=${directoryExists(emulatorPath) ? emulatorPath : 'missing'}`);
}

const sdkPath = findAndroidSdk();

if (!sdkPath) {
  console.error(
    [
      'Android SDK not found.',
      'Checked:',
      ...sdkCandidates.map((candidate) => `- ${candidate}`),
      'Set ANDROID_HOME or install the SDK in ~/Library/Android/sdk.',
    ].join('\n')
  );
  process.exit(1);
}

if (args.includes('--check')) {
  printCheckReport(sdkPath);
  process.exit(0);
}

let useCi = process.env.CI === '1';
const forwardedArgs = [];

for (const arg of args) {
  if (arg === '--non-interactive') {
    useCi = true;
    continue;
  }

  forwardedArgs.push(arg);
}

const platformToolsPath = path.join(sdkPath, 'platform-tools');
const emulatorPath = path.join(sdkPath, 'emulator');
const nextEnv = {
  ...process.env,
  ANDROID_HOME: sdkPath,
  ANDROID_SDK_ROOT: sdkPath,
  PATH: formatPathEntries([platformToolsPath, emulatorPath, process.env.PATH ?? '']),
};

if (useCi) {
  nextEnv.CI = '1';
}

let selectedPort = null;
if (!hasPortArg(forwardedArgs)) {
  const preferredPort = 8081;
  selectedPort = findAvailablePort(preferredPort);
  if (selectedPort !== preferredPort) {
    console.log(`Port ${preferredPort} is unavailable, starting Expo on port ${selectedPort}.`);
  }
  forwardedArgs.push('--port', String(selectedPort));
}

const emulatorDetected = hasAndroidEmulator();

if (!hasHostArg(forwardedArgs) && emulatorDetected) {
  console.log('Android emulator detected, using localhost host mode.');
  forwardedArgs.push('--localhost');
}

if (emulatorDetected) {
  runAdbCommand(['shell', 'am', 'force-stop', 'host.exp.exponent']);
  if (selectedPort !== null) {
    runAdbCommand(['reverse', `tcp:${selectedPort}`, `tcp:${selectedPort}`]);
  }
}

const npxCommand = process.platform === 'win32' ? 'npx.cmd' : 'npx';
const child = spawn(npxCommand, ['expo', 'start', '--android', ...forwardedArgs], {
  cwd: process.cwd(),
  env: nextEnv,
  stdio: 'inherit',
});

child.on('exit', (code, signal) => {
  if (signal) {
    process.kill(process.pid, signal);
    return;
  }

  process.exit(code ?? 1);
});

child.on('error', (error) => {
  console.error(error instanceof Error ? error.message : String(error));
  process.exit(1);
});
