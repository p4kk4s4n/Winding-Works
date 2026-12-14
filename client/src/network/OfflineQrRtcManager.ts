import { MAX_PARTY_SIZE } from '../../../shared/gameData';
import type {
  CharacterId,
  FloorLayout,
  GameSnapshot,
  SkillCheckPrompt,
  SoundEventPayload,
} from '../../../shared/types';
import type { LocalGameEngine } from '../engine/LocalGameEngine';
import type { HostInboundMsg, PeerInboundMsg } from './WebRtcRoomManager';

export type OfflineSlotId = 2 | 3 | 4;

export interface OfflineSlotSummary {
  slotId: OfflineSlotId;
  status: 'empty' | 'waiting_reply' | 'connected';
  playerName?: string;
}

interface CompactSignalPayload {
  v: 1;
  t: 'o' | 'a';
  r: string;
  s: OfflineSlotId;
  d: string;
}

const TOKEN_COMPRESSED_PREFIX = 'WW1:';
const TOKEN_RAW_PREFIX = 'WW0:';

function toBase64Url(bytes: Uint8Array): string {
  let bin = '';
  for (let i = 0; i < bytes.length; i++) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromBase64Url(str: string): Uint8Array {
  const padded = str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

async function deflateRaw(bytes: Uint8Array): Promise<Uint8Array | null> {
  if (typeof CompressionStream === 'undefined') return null;
  try {
    const cs = new CompressionStream('deflate-raw');
    const copy = new Uint8Array(bytes.length);
    copy.set(bytes);
    const stream = new Blob([copy]).stream().pipeThrough(cs);
    const buf = await Promise.race([
      new Response(stream).arrayBuffer(),
      new Promise<never>((_, reject) =>
        window.setTimeout(() => reject(new Error('deflate timeout')), 1500)
      ),
    ]);
    return new Uint8Array(buf);
  } catch {
    return null;
  }
}

async function inflateRaw(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('This browser lacks CompressionStream decompression support.');
  }
  const ds = new DecompressionStream('deflate-raw');
  const copy = new Uint8Array(bytes.length);
  copy.set(bytes);
  const stream = new Blob([copy]).stream().pipeThrough(ds);
  const buf = await new Response(stream).arrayBuffer();
  return new Uint8Array(buf);
}

function compactSdp(rawSdp: string): string {
  const lines = rawSdp.replace(/\r\n/g, '\n').split('\n');
  const kept: string[] = [];
  const udpCandidates: { line: string; score: number }[] = [];
  const otherCandidates: { line: string; score: number }[] = [];

  for (const line of lines) {
    if (!line) continue;
    if (
      line.startsWith('a=msid-semantic:') ||
      line.startsWith('a=extmap-allow-mixed') ||
      line.startsWith('a=ice-options:trickle')
    ) {
      continue;
    }
    if (line.startsWith('a=candidate:')) {
      if (!line.includes(' typ host')) continue;
      const trimmedCandidate = line.replace(
        /\s+(generation|ufrag|network-id|network-cost)\s+\S+/g,
        ''
      );
      let score = 0;
      const isUdp = /\sudp\s/i.test(trimmedCandidate);
      if (isUdp) score += 10;
      // Prefer IPv4 private LAN & mDNS .local host candidates over link-local IPv6
      if (!trimmedCandidate.includes('fe80:') && !trimmedCandidate.includes(':')) score += 5;
      else if (trimmedCandidate.includes('.local')) score += 4;
      const entry = { line: trimmedCandidate, score };
      if (isUdp) udpCandidates.push(entry);
      else otherCandidates.push(entry);
      continue;
    }
    kept.push(line);
  }

  const pool = udpCandidates.length > 0 ? udpCandidates : otherCandidates;
  pool.sort((a, b) => b.score - a.score);
  for (const c of pool.slice(0, 3)) {
    kept.push(c.line);
  }
  return kept.join('\n');
}

function restoreSdp(compact: string): string {
  const clean = compact.replace(/\r\n/g, '\n').replace(/\n+$/, '');
  return `${clean.replace(/\n/g, '\r\n')}\r\n`;
}

async function encodeOfflineToken(payload: CompactSignalPayload): Promise<string> {
  const jsonBytes = new TextEncoder().encode(JSON.stringify(payload));
  const deflated = await deflateRaw(jsonBytes);
  if (deflated && deflated.length < jsonBytes.length) {
    return `${TOKEN_COMPRESSED_PREFIX}${toBase64Url(deflated)}`;
  }
  return `${TOKEN_RAW_PREFIX}${toBase64Url(jsonBytes)}`;
}

async function decodeOfflineToken(raw: string): Promise<CompactSignalPayload> {
  const trimmed = raw.trim();
  let jsonBytes: Uint8Array;

  if (trimmed.startsWith(TOKEN_COMPRESSED_PREFIX)) {
    const compressed = fromBase64Url(trimmed.slice(TOKEN_COMPRESSED_PREFIX.length));
    jsonBytes = await inflateRaw(compressed);
  } else if (trimmed.startsWith(TOKEN_RAW_PREFIX)) {
    jsonBytes = fromBase64Url(trimmed.slice(TOKEN_RAW_PREFIX.length));
  } else {
    throw new Error('Invalid offline pairing code. Expected WW1: or WW0: QR code.');
  }

  const parsed = JSON.parse(new TextDecoder().decode(jsonBytes)) as Partial<CompactSignalPayload>;
  if (
    parsed.v !== 1 ||
    (parsed.t !== 'o' && parsed.t !== 'a') ||
    typeof parsed.r !== 'string' ||
    typeof parsed.d !== 'string' ||
    (parsed.s !== 2 && parsed.s !== 3 && parsed.s !== 4)
  ) {
    throw new Error('Malformed offline Wi-Fi handshake token.');
  }

  return parsed as CompactSignalPayload;
}

export function isOfflineSignalToken(raw: string): boolean {
  const trimmed = raw.trim();
  return trimmed.startsWith(TOKEN_COMPRESSED_PREFIX) || trimmed.startsWith(TOKEN_RAW_PREFIX);
}

async function waitForLanIceGathering(
  pc: RTCPeerConnection,
  timeoutMs = 1800
): Promise<void> {
  if (pc.iceGatheringState === 'complete') return;

  await new Promise<void>((resolve) => {
    let settled = false;
    let candidateGraceTimer: number | null = null;
    const maxTimer = window.setTimeout(() => done(), timeoutMs);

    const done = () => {
      if (settled) return;
      settled = true;
      window.clearTimeout(maxTimer);
      if (candidateGraceTimer !== null) window.clearTimeout(candidateGraceTimer);
      pc.removeEventListener('icegatheringstatechange', onStateChange);
      pc.removeEventListener('icecandidate', onCandidate);
      resolve();
    };

    const onStateChange = () => {
      if (pc.iceGatheringState === 'complete') done();
    };

    const onCandidate = (ev: RTCPeerConnectionIceEvent) => {
      if (!ev.candidate) {
        done();
      } else if (candidateGraceTimer === null && ev.candidate.candidate.includes(' typ host')) {
        // Give extra 450ms for any secondary Wi-Fi / mDNS host candidates then resolve cleanly
        candidateGraceTimer = window.setTimeout(() => done(), 450);
      }
    };

    pc.addEventListener('icegatheringstatechange', onStateChange);
    pc.addEventListener('icecandidate', onCandidate);
  });
}

interface HostSlotInternal {
  slotId: OfflineSlotId;
  playerId: string;
  status: 'empty' | 'waiting_reply' | 'connected';
  playerName?: string;
  inviteToken?: string;
  pc?: RTCPeerConnection;
  dc?: RTCDataChannel;
}

export class OfflineQrRtcHost {
  public readonly roomCode: string;
  private engine: LocalGameEngine;
  private slots: Map<OfflineSlotId, HostSlotInternal> = new Map();
  private onStateChange?: (slots: OfflineSlotSummary[], guestCount: number) => void;
  private onSlotConnected?: (slotId: OfflineSlotId, playerName: string) => void;

  constructor(
    engine: LocalGameEngine,
    roomCode: string,
    onStateChange?: (slots: OfflineSlotSummary[], guestCount: number) => void,
    onSlotConnected?: (slotId: OfflineSlotId, playerName: string) => void
  ) {
    this.engine = engine;
    this.roomCode = roomCode.toUpperCase();
    this.onStateChange = onStateChange;
    this.onSlotConnected = onSlotConnected;

    for (const slotId of [2, 3, 4] as OfflineSlotId[]) {
      this.slots.set(slotId, {
        slotId,
        playerId: `qr-slot-${slotId}`,
        status: 'empty',
      });
    }
  }

  public getSlotSummaries(): OfflineSlotSummary[] {
    return ([2, 3, 4] as OfflineSlotId[]).map((slotId) => {
      const s = this.slots.get(slotId)!;
      return {
        slotId,
        status: s.status,
        playerName: s.playerName,
      };
    });
  }

  public getConnectedGuestCount(): number {
    let count = 0;
    for (const s of this.slots.values()) {
      if (s.status === 'connected') count++;
    }
    return count;
  }

  public getNextPairableSlotId(): OfflineSlotId | null {
    for (const s of this.slots.values()) {
      if (s.status !== 'connected') return s.slotId;
    }
    return null;
  }

  private notifyChange(): void {
    this.onStateChange?.(this.getSlotSummaries(), this.getConnectedGuestCount());
  }

  private closeSlotTransport(slot: HostSlotInternal, removePlayer: boolean): void {
    try {
      slot.dc?.close();
    } catch {
      // Ignore
    }
    try {
      slot.pc?.close();
    } catch {
      // Ignore
    }
    slot.dc = undefined;
    slot.pc = undefined;
    slot.inviteToken = undefined;
    slot.playerName = undefined;
    slot.status = 'empty';
    if (removePlayer) {
      this.engine.removeHumanPlayer(slot.playerId);
    }
  }

  public async prepareSlotInvite(preferredSlotId?: OfflineSlotId): Promise<{
    slotId: OfflineSlotId;
    inviteToken: string;
  }> {
    if (typeof RTCPeerConnection === 'undefined') {
      throw new Error('WebRTC is not supported in this browser.');
    }

    const targetId = preferredSlotId ?? this.getNextPairableSlotId();
    if (!targetId) {
      throw new Error('All 4 device slots (Host + 3 Guests) are already connected!');
    }
    const slot = this.slots.get(targetId)!;
    if (slot.status === 'connected') {
      throw new Error(`Device slot ${targetId} is already connected.`);
    }

    this.closeSlotTransport(slot, false);

    const pc = new RTCPeerConnection({ iceServers: [] });
    const dc = pc.createDataChannel('ww-game', { ordered: true });
    slot.pc = pc;
    slot.dc = dc;

    dc.onopen = () => {
      slot.status = 'connected';
      this.safeSend(dc, { type: 'welcome', assignedId: slot.playerId });
      const { layout, hash } = this.engine.getCurrentLayoutPayload();
      this.safeSend(dc, { type: 'layout', layout, hash });
      this.notifyChange();
    };

    dc.onmessage = (ev) => {
      if (typeof ev.data !== 'string') return;
      let msg: HostInboundMsg;
      try {
        msg = JSON.parse(ev.data) as HostInboundMsg;
      } catch {
        return;
      }
      if (!msg || typeof msg !== 'object') return;

      switch (msg.type) {
        case 'join': {
          const joined = this.engine.addHumanPlayer(slot.playerId, msg.name, msg.characterId);
          if (!joined) {
            this.closeSlotTransport(slot, false);
            this.notifyChange();
            return;
          }
          slot.playerName = msg.name.trim().slice(0, 16) || `Device ${slot.slotId}`;
          slot.status = 'connected';
          this.notifyChange();
          this.onSlotConnected?.(slot.slotId, slot.playerName);
          break;
        }
        case 'input':
          this.engine.setInput(msg.input, slot.playerId);
          break;
        case 'setCharacter':
          this.engine.setCharacter(msg.characterId, slot.playerId);
          break;
        case 'setTrinkets':
          this.engine.setTrinkets(msg.trinkets, slot.playerId);
          break;
        case 'ability':
          this.engine.activateAbility(slot.playerId);
          break;
        case 'useItem':
          this.engine.useItem(msg.slotIndex, slot.playerId);
          break;
        case 'skillCheckResult':
          this.engine.submitSkillCheck(msg.id, msg.result, slot.playerId);
          break;
        case 'vote':
          this.engine.castVote(msg.perkId, slot.playerId);
          break;
        case 'shopBuy':
          this.engine.buyShopItem(msg.itemId, slot.playerId);
          break;
        case 'shopReady':
          this.engine.markShopReady(slot.playerId);
          break;
        case 'returnLobby':
          this.engine.returnToLobby();
          break;
      }
    };

    const handleDisconnect = () => {
      if (slot.pc !== pc) return;
      this.closeSlotTransport(slot, true);
      this.notifyChange();
    };

    dc.onclose = handleDisconnect;
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed' || pc.connectionState === 'closed') {
        handleDisconnect();
      }
    };

    const offer = await pc.createOffer();
    await pc.setLocalDescription(offer);
    await waitForLanIceGathering(pc, 1800);

    const localSdp = pc.localDescription?.sdp;
    if (!localSdp) {
      throw new Error('Failed to generate local WebRTC offer.');
    }

    const token = await encodeOfflineToken({
      v: 1,
      t: 'o',
      r: this.roomCode,
      s: targetId,
      d: compactSdp(localSdp),
    });

    slot.status = 'waiting_reply';
    slot.inviteToken = token;
    this.notifyChange();

    return { slotId: targetId, inviteToken: token };
  }

  public async acceptGuestReply(rawToken: string): Promise<{
    slotId: OfflineSlotId;
  }> {
    if (this.engine.getHumanCount() >= MAX_PARTY_SIZE) {
      throw new Error('Room is already full (4/4 players).');
    }

    const payload = await decodeOfflineToken(rawToken);
    if (payload.t !== 'a') {
      throw new Error('This is a Host Invite QR, not a Guest Reply QR!');
    }
    if (payload.r !== this.roomCode) {
      throw new Error(
        `Reply QR belongs to room ${payload.r}, not current room ${this.roomCode}.`
      );
    }

    const slot = this.slots.get(payload.s);
    if (!slot || !slot.pc || slot.status !== 'waiting_reply') {
      throw new Error(
        `Slot ${payload.s} is not waiting for a reply. Refresh the Invite QR first.`
      );
    }

    const answerSdp = restoreSdp(payload.d);
    await slot.pc.setRemoteDescription({ type: 'answer', sdp: answerSdp });

    // Wait briefly for DataChannel open so host sees instant pairing feedback
    const dc = slot.dc;
    if (dc && dc.readyState !== 'open') {
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          reject(
            new Error(
              'Timed out opening direct Wi-Fi connection. Ensure both devices share the same Wi-Fi network without client isolation.'
            )
          );
        }, 6000);

        const onOpen = () => {
          window.clearTimeout(timer);
          dc.removeEventListener('open', onOpen);
          resolve();
        };
        dc.addEventListener('open', onOpen);
      });
    }

    return { slotId: payload.s };
  }

  private safeSend(dc: RTCDataChannel | undefined, msg: PeerInboundMsg): void {
    try {
      if (dc && dc.readyState === 'open') {
        dc.send(JSON.stringify(msg));
      }
    } catch {
      // Ignore send errors on closing channel
    }
  }

  public broadcastSnapshot(snapshot: GameSnapshot): void {
    const serialized = JSON.stringify({ type: 'snapshot', snapshot } satisfies PeerInboundMsg);
    for (const slot of this.slots.values()) {
      try {
        if (slot.dc && slot.dc.readyState === 'open') {
          slot.dc.send(serialized);
        }
      } catch {
        // Ignore
      }
    }
  }

  public broadcastLayout(layout: FloorLayout, hash: string): void {
    for (const slot of this.slots.values()) {
      this.safeSend(slot.dc, { type: 'layout', layout, hash });
    }
  }

  public broadcastSound(sound: SoundEventPayload): void {
    for (const slot of this.slots.values()) {
      this.safeSend(slot.dc, { type: 'sound', sound });
    }
  }

  public sendSkillCheck(targetPlayerId: string, prompt: SkillCheckPrompt): void {
    for (const slot of this.slots.values()) {
      if (slot.playerId === targetPlayerId) {
        this.safeSend(slot.dc, { type: 'skillCheck', prompt });
        break;
      }
    }
  }

  public sendPickupNotice(targetPlayerId: string, label: string): void {
    for (const slot of this.slots.values()) {
      if (slot.playerId === targetPlayerId) {
        this.safeSend(slot.dc, { type: 'pickupNotice', label });
        break;
      }
    }
  }

  public destroy(): void {
    for (const slot of this.slots.values()) {
      this.closeSlotTransport(slot, false);
    }
  }
}

export class OfflineQrRtcGuest {
  private pc: RTCPeerConnection | null = null;
  private dc: RTCDataChannel | null = null;
  private settled = false;
  private playerName: string;
  private characterId: CharacterId;
  private callbacks: {
    onConnected: (assignedId: string, roomCode: string) => void;
    onMessage: (msg: PeerInboundMsg) => void;
    onError: (reason: string) => void;
    onClose: () => void;
  };
  private currentRoomCode = 'OFFL';

  constructor(
    playerName: string,
    characterId: CharacterId,
    callbacks: {
      onConnected: (assignedId: string, roomCode: string) => void;
      onMessage: (msg: PeerInboundMsg) => void;
      onError: (reason: string) => void;
      onClose: () => void;
    }
  ) {
    this.playerName = playerName;
    this.characterId = characterId;
    this.callbacks = callbacks;
  }

  public async acceptHostInvite(rawToken: string): Promise<{
    answerToken: string;
    roomCode: string;
    slotId: OfflineSlotId;
  }> {
    if (typeof RTCPeerConnection === 'undefined') {
      throw new Error('WebRTC is not supported in this browser.');
    }

    const payload = await decodeOfflineToken(rawToken);
    if (payload.t !== 'o') {
      throw new Error('This is a Guest Reply QR, not a Host Invite QR!');
    }

    this.resetPeerOnly();
    this.currentRoomCode = payload.r;

    const pc = new RTCPeerConnection({ iceServers: [] });
    this.pc = pc;

    pc.ondatachannel = (ev) => {
      const dc = ev.channel;
      this.dc = dc;

      dc.onopen = () => {
        this.send({
          type: 'join',
          name: this.playerName,
          characterId: this.characterId,
        });
      };

      dc.onmessage = (msgEv) => {
        if (typeof msgEv.data !== 'string') return;
        let msg: PeerInboundMsg;
        try {
          msg = JSON.parse(msgEv.data) as PeerInboundMsg;
        } catch {
          return;
        }
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'welcome' && !this.settled) {
          this.settled = true;
          this.callbacks.onConnected(msg.assignedId, this.currentRoomCode);
        }
        this.callbacks.onMessage(msg);
      };

      dc.onclose = () => {
        if (!this.settled) {
          this.settled = true;
          this.callbacks.onError('Host closed or room is full (4/4 players).');
        } else {
          this.callbacks.onClose();
        }
      };
    };

    pc.onconnectionstatechange = () => {
      if (pc.connectionState === 'failed') {
        if (!this.settled) {
          this.settled = true;
          this.callbacks.onError(
            'Could not reach Host over local Wi-Fi. Check that both devices are on the same Wi-Fi.'
          );
        } else {
          this.callbacks.onClose();
        }
      }
    };

    await pc.setRemoteDescription({
      type: 'offer',
      sdp: restoreSdp(payload.d),
    });

    const answer = await pc.createAnswer();
    await pc.setLocalDescription(answer);
    await waitForLanIceGathering(pc, 1800);

    const localSdp = pc.localDescription?.sdp;
    if (!localSdp) {
      throw new Error('Failed to generate local WebRTC reply.');
    }

    const answerToken = await encodeOfflineToken({
      v: 1,
      t: 'a',
      r: payload.r,
      s: payload.s,
      d: compactSdp(localSdp),
    });

    return {
      answerToken,
      roomCode: payload.r,
      slotId: payload.s,
    };
  }

  public send(msg: HostInboundMsg): void {
    try {
      if (this.dc && this.dc.readyState === 'open') {
        this.dc.send(JSON.stringify(msg));
      }
    } catch {
      // Ignore send errors on closing channel
    }
  }

  private resetPeerOnly(): void {
    this.settled = false;
    try {
      this.dc?.close();
    } catch {
      // Ignore
    }
    try {
      this.pc?.close();
    } catch {
      // Ignore
    }
    this.dc = null;
    this.pc = null;
  }

  public destroy(): void {
    this.resetPeerOnly();
  }
}
