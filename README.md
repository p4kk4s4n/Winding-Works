# Winding Works

**Winding Works** is a local Wi-Fi 3D co-op survival-extraction game built with React, Three.js / React Three Fiber, Zustand, Tailwind CSS, Node.js, Express, and Socket.IO.

## Features
- **8 Playable Toy Mascots:** Pip, Bram, Kiki, Luma, Mochi, Gordo, Sora, and Vex — each with bespoke procedural 3D PBR rigs, unique stats, and active/passive/toggle abilities.
- **3 Unraveled Enemies:** Jack-in-the-Box, Wind-Up Hound, and Porcelain Marionette with Stealth-priority aggro targeting, raycast Line-of-Sight, and Crouch stealth mechanics.
- **Free Third-Person Orbit Camera & Full Controls:** Right-click drag or Mouse-Look (`L`), scroll wheel zoom, wall-collision spring arm, camera-relative `WASD`, `Shift` sprint with stamina & floor pickups, `C / Ctrl` crouch stealth, `E` Dynamo Core extraction & radial Skill Checks, and mobile dual-thumb touch controls with right-screen drag look.
- **Procedural Toy Factory Floors:** Interconnected rooms, multi-prop cover islands (tall shelves, stacked crates, clockmaker workbenches, gear pillars, armoires), 30-second Panic Mode, odd-floor Card Votes, even-floor Clockmaker's Lift Shop, and escalating Floor 3+ Blackouts.
- **Zero-Install LAN Wi-Fi Join + PWA:** Built-in IPv4 discovery, scannable Lobby QR code, **Install App (PWA)** button, and **Auto-Update** checker in Settings.

## Running Locally & Hosting on Wi-Fi
```bash
npm run install:all
npm run build
npm start
```
Open `http://localhost:3000` on the host machine, or join from any phone, tablet, or laptop on the same Wi-Fi via `http://<LAN-IP>:3000` (or scan the Lobby QR code).
