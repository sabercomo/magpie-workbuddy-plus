// Windows-only integration suite; explicitly run by the Windows CI job.
// No real backend, external network, fixed port, account files or firewall writes.
import assert from 'node:assert/strict';
import { execFile, spawn } from 'node:child_process';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const windows = process.platform === 'win32';
const ps = windows ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32',
  'WindowsPowerShell', 'v1.0', 'powershell.exe') : '';
// Bypass applies to this child process only; no persistent policy changes.
const psArgs = ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass'];
const script = fileURLToPath(new URL('../scripts/diagnose-windows.ps1', import.meta.url));
const exec = promisify(execFile);
const options = { skip: !windows, timeout: 165_000 };
const identity = '<title>WorkBuddy Plus</title><script src="/board.js"></script><script src="/app.js"></script>';
const privateBody = 'WBPLUS_CI_PRIVATE_BODY';
const privateHeader = 'WBPLUS_CI_PRIVATE_HEADER';

async function diagnose(port) {
  assert.notEqual(port, 3439, 'Never probe the production default port');
  let result;
  try {
    result = await exec(ps, [...psArgs, '-File', script, '-Port', String(port), '-TimeoutMs', '3000'], {
      timeout: 120_000, maxBuffer: 256 * 1024, windowsHide: true,
    });
  } catch {
    // Never print child output, even if a privacy regression causes failure.
    throw new Error('Diagnostic process failed or timed out (raw output withheld)');
  }
  const report = result.stdout;
  assert.ok(!/WBPLUS_CI_PRIVATE_|[a-z]:\\|\\\\|powershell\.exe/i.test(report + result.stderr),
    'Report leaked a fixture secret, raw path or unrecognized executable name');
  assert.ok(!result.stderr.trim(), 'Unexpected diagnostic stderr (withheld)');
  assert.ok(report.includes(`Port: ${port} (127.0.0.1)`), 'Incorrect report port');
  assert.ok(report.includes('No account/config/log contents, command lines, full paths, rule names, or non-loopback addresses included.'),
    'Full diagnostic report was not produced');
  return report;
}

function expectLine(report, line) {
  // Boolean assertion avoids echoing a possibly sensitive raw report.
  assert.ok(report.split(/\r?\n/).includes(line), `Missing report line: ${line}`);
}

async function nodeListener(t, body) {
  const requests = [];
  const sockets = new Set();
  const server = createServer((req, res) => {
    requests.push(req.method === 'GET' && req.url === '/' && req.httpVersion === '1.0' &&
      req.headers.host === `127.0.0.1:${server.address().port}` &&
      !('authorization' in req.headers) && !('proxy-authorization' in req.headers) && !('cookie' in req.headers));
    res.writeHead(200, { 'Content-Type': 'text/html', 'Content-Length': Buffer.byteLength(body),
      'X-Fixture-Secret': privateHeader, Connection: 'close' });
    res.end(body);
  });
  server.on('connection', socket => {
    sockets.add(socket);
    socket.once('close', () => sockets.delete(socket));
  });
  t.after(async () => {
    for (const socket of sockets) socket.destroy();
    if (server.listening) await new Promise(resolve => server.close(resolve));
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  assert.notEqual(port, 3439);
  return { server, port, requests };
}

async function waitFor(read, ms, description) {
  const deadline = Date.now() + ms;
  for (;;) {
    const value = read();
    if (value) return value;
    if (Date.now() >= deadline) throw new Error(`Timed out: ${description}`);
    await delay(50);
  }
}

// A real listener owned by powershell.exe, not node.exe/bun.exe. Keep it
// alive through both listener snapshots, even after the HTTP client closes.
async function otherListener(t, body) {
  const command = String.raw`
$ErrorActionPreference = 'Stop'
if ($PSVersionTable.PSEdition -ne 'Desktop' -or $PSVersionTable.PSVersion.Major -ne 5 -or $PSVersionTable.PSVersion.Minor -ne 1) { throw 'Expected Windows PowerShell 5.1' }
$listener = [Net.Sockets.TcpListener]::new([Net.IPAddress]::Loopback, 0)
$listener.ExclusiveAddressUse = $true
try {
    $listener.Start()
    $port = $listener.LocalEndpoint.Port
    if ($port -eq 3439) { throw 'Unexpected default port allocation' }
    [Console]::WriteLine(('READY {0}' -f $port))
    [Console]::Out.Flush()
    $accept = $listener.AcceptTcpClientAsync()
    if (-not $accept.Wait(120000)) { throw 'No fixture connection' }
    $client = $accept.Result
    try {
        $stream = $client.GetStream()
        $stream.ReadTimeout = 10000
        $stream.WriteTimeout = 10000
        $reader = [IO.StreamReader]::new($stream, [Text.Encoding]::ASCII)
        if ($reader.ReadLine() -ne 'GET / HTTP/1.0') { throw 'Unexpected request method or path' }
        $hostOk = $false; $end = $false
        for ($i = 0; $i -lt 32; $i++) {
            $line = $reader.ReadLine()
            if ($null -eq $line) { break }
            if ($line -eq '') { $end = $true; break }
            if ($line -eq ('Host: 127.0.0.1:{0}' -f $port)) { $hostOk = $true }
            if ($line -match '^(Authorization|Proxy-Authorization|Cookie):') { throw 'Unexpected credential header' }
        }
        if (-not $hostOk -or -not $end) { throw 'Invalid fixture request headers' }
        $body = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('${Buffer.from(body).toString('base64')}'))
        $nl = [Environment]::NewLine
        $header = 'HTTP/1.0 200 OK' + $nl + 'Content-Type: text/html' + $nl + 'Content-Length: ' + [Text.Encoding]::UTF8.GetByteCount($body) + $nl + 'X-Fixture-Secret: ${privateHeader}' + $nl + 'Connection: close' + $nl + $nl
        $bytes = [Text.Encoding]::UTF8.GetBytes($header + $body)
        $stream.Write($bytes, 0, $bytes.Length)
        $stream.Flush()
        [Console]::WriteLine('REQUEST_OK')
        [Console]::Out.Flush()
    } finally { $client.Close() }
    [void][Console]::ReadLine()
} finally { $listener.Stop() }
`;
  const child = spawn(ps, [...psArgs, '-EncodedCommand', Buffer.from(command, 'utf16le').toString('base64')], {
    stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true,
  });
  let failed = false;
  child.on('error', () => { failed = true; });
  child.stdin.on('error', () => {});
  const closed = new Promise(resolve => child.once('close', resolve));
  const messages = createInterface({ input: child.stdout });
  let port = 0;
  let requested = false;
  messages.on('line', line => {
    const match = /^READY (\d+)$/.exec(line);
    if (match) port = Number(match[1]);
    if (line === 'REQUEST_OK') requested = true;
  });
  t.after(async () => {
    child.stdin.end();
    if (!(await Promise.race([closed.then(() => true), delay(2000, false, { ref: false })]))) {
      child.kill(); // Only our own fixture child, never a discovered listener.
      await closed;
    }
    messages.close();
  });
  function live() {
    if (failed || child.exitCode !== null || child.signalCode !== null) throw new Error('Fixture process stopped unexpectedly');
  }
  await waitFor(() => { live(); return port; }, 20_000, 'fixture readiness');
  assert.ok(port > 0 && port <= 65535 && port !== 3439);
  return { port, pid: child.pid, requestSeen: () => waitFor(() => { live(); return requested; }, 5000, 'fixture HTTP request') };
}

test('released ephemeral port is not listening', options, async t => {
  const { server, port, requests } = await nodeListener(t, 'unused');
  await new Promise((resolve, reject) => server.close(err => err ? reject(err) : resolve()));
  const report = await diagnose(port);
  expectLine(report, 'Diagnosis: BACKEND_NOT_LISTENING');
  expectLine(report, 'Listener: none; stable snapshot: yes; owner class: unknown');
  expectLine(report, 'TCP: refused; HTTP: not-tested; HTTP status: 0');
  assert.ok(!/^Listener PID=/m.test(report), 'A released port cannot have an owner');
  assert.deepEqual(requests, []);
});

test('known runtime serving a valid static homepage is healthy', options, async t => {
  const { port, requests } = await nodeListener(t, identity + privateBody);
  const report = await diagnose(port);
  expectLine(report, 'Diagnosis: HEALTHY');
  expectLine(report, 'Listener: target; stable snapshot: yes; owner class: runtime');
  expectLine(report, 'TCP: connected; HTTP: plus; HTTP status: 200');
  expectLine(report, `Listener PID=${process.pid}; bind=loopback-v4; program=node.exe; path readable=True`);
  assert.deepEqual(requests, [true], 'Exactly one unauthenticated root GET');
});

test('foreign executable with incomplete identity is a suspected port conflict', options, async t => {
  const { port, pid, requestSeen } = await otherListener(t, '<title>WorkBuddy Plus</title><script src="/board.js"></script>' + privateBody);
  const report = await diagnose(port);
  await requestSeen();
  expectLine(report, 'Diagnosis: PORT_CONFLICT');
  expectLine(report, 'Listener: target; stable snapshot: yes; owner class: other');
  expectLine(report, 'TCP: connected; HTTP: unexpected; HTTP status: 200');
  expectLine(report, `Listener PID=${pid}; bind=loopback-v4; program=other-executable; path readable=True`);
});

test('foreign executable with full identity is healthy, not a conflict', options, async t => {
  const { port, pid, requestSeen } = await otherListener(t, identity + privateBody);
  const report = await diagnose(port);
  await requestSeen();
  expectLine(report, 'Diagnosis: HEALTHY');
  expectLine(report, 'Listener: target; stable snapshot: yes; owner class: other');
  expectLine(report, 'TCP: connected; HTTP: plus; HTTP status: 200');
  expectLine(report, `Listener PID=${pid}; bind=loopback-v4; program=other-executable; path readable=True`);
});
