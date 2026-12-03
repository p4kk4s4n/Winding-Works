import os from 'os';

const VIRTUAL_KEYWORDS = [
  'virtual',
  'vmware',
  'vbox',
  'wsl',
  'hyper-v',
  'vethernet',
  'docker',
  'tailscale',
  'loopback',
  'nordlynx',
  'zerotier',
  'hamachi',
];

export function getLanIPv4Candidates(): string[] {
  const interfaces = os.networkInterfaces();
  const candidates: { address: string; priority: number }[] = [];

  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;
    const lower = name.toLowerCase();
    const isVirtual = VIRTUAL_KEYWORDS.some((kw) => lower.includes(kw));

    for (const info of addrs) {
      if (info.family !== 'IPv4' || info.internal) continue;
      let priority = 10;
      if (info.address.startsWith('192.168.')) priority = 1;
      else if (info.address.startsWith('10.')) priority = 2;
      else if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(info.address)) priority = 3;

      if (isVirtual) priority += 20;
      candidates.push({ address: info.address, priority });
    }
  }

  candidates.sort((a, b) => a.priority - b.priority);
  const seen = new Set<string>();
  const unique: string[] = [];
  for (const c of candidates) {
    if (!seen.has(c.address)) {
      seen.add(c.address);
      unique.push(c.address);
    }
  }
  return unique.length > 0 ? unique : ['127.0.0.1'];
}

export function getLanIPv4Address(): string {
  return getLanIPv4Candidates()[0] ?? '127.0.0.1';
}

export function printLanStartupBanner(ip: string, port: number): void {
  const url = `http://${ip}:${port}`;
  const line = '='.repeat(58);
  console.log('');
  console.log(line);
  console.log('  WINDING WORKS — Local Wi-Fi 3D Co-Op Server Ready');
  console.log(line);
  console.log(`  Local Host : http://localhost:${port}`);
  console.log(`  LAN Join   : ${url}`);
  console.log('  Open the LAN URL on any phone, tablet, or laptop on Wi-Fi');
  console.log('  or scan the QR code inside the Workshop Lobby.');
  console.log(line);
  console.log('');
}
