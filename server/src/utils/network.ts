import os from 'os';

export function getLanIPv4Address(): string {
  const interfaces = os.networkInterfaces();
  const candidates: { address: string; priority: number }[] = [];

  for (const [name, addrs] of Object.entries(interfaces)) {
    if (!addrs) continue;
    const lower = name.toLowerCase();
    // Skip virtual adapters when a real Wi-Fi/Ethernet adapter is available
    const isVirtual =
      lower.includes('virtual') ||
      lower.includes('vmware') ||
      lower.includes('vbox') ||
      lower.includes('wsl') ||
      lower.includes('hyper-v') ||
      lower.includes('docker') ||
      lower.includes('tailscale');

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
  return candidates[0]?.address ?? '127.0.0.1';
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
