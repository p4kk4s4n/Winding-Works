import Peer, { DataConnection } from 'peerjs';
import type {
  CharacterId,
  FloorLayout,
  GameSnapshot,
  PerkCardId,
  PlayerInput,
  ShopItemId,
  SkillCheckPrompt,
  SoundEventPayload,
  TrinketId,
} from '../../../shared/types';
import type { LocalGameEngine } from '../engine/LocalGameEngine';

export type HostInboundMsg =
  | { type: 'join'; name: string; characterId?: CharacterId }
  | { type: 'input'; input: PlayerInput }
  | { type: 'setCharacter'; characterId: CharacterId }
  | { type: 'setTrinkets'; trinkets: TrinketId[] }
  | { type: 'ability' }
  | { type: 'useItem'; slotIndex: number }
  | { type: 'skillCheckResult'; id: string; result: 'good' | 'perfect' | 'fail' }
  | { type: 'vote'; perkId: PerkCardId }
  | { type: 'shopBuy'; itemId: ShopItemId }
  | { type: 'shopReady' }
  | { type: 'returnLobby' };

export type PeerInboundMsg =
  | { type: 'welcome'; assignedId: string }
  | { type: 'layout'; layout: FloorLayout; hash: string }
  | { type: 'snapshot'; snapshot: GameSnapshot }
  | { type: 'skillCheck'; prompt: SkillCheckPrompt }
  | { type: 'sound'; sound: SoundEventPayload }
  | { type: 'pickupNotice'; label: string };

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export function generateRoomCode(): string {
  let code = '';
  for (let i = 0; i < 4; i++) {
    code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
  }
  return code;
}

export class WebRtcHostSession {
  public readonly roomCode: string;
  public readonly shareUrl: string;
  private peer: Peer;
  private engine: LocalGameEngine;
  private conns: Map<string, DataConnection> = new Map();
  private onPeerCountChange?: (count: number) => void;

  constructor(
    engine: LocalGameEngine,
    roomCode: string,
    onReady: (info: { roomCode: string; shareUrl: string }) => void,
    onError: (message: string) => void,
    onPeerCountChange?: (count: number) => void
  ) {
    this.engine = engine;
    this.roomCode = roomCode.toUpperCase();
    this.onPeerCountChange = onPeerCountChange;
    const base = `${window.location.origin}${window.location.pathname}`;
    this.shareUrl = `${base}?room=${this.roomCode}`;

    this.peer = new Peer(`ww-room-${this.roomCode}`);

    this.peer.on('open', () => {
      onReady({ roomCode: this.roomCode, shareUrl: this.shareUrl });
    });

    this.peer.on('connection', (conn) => {
      const playerId = `rtc-${conn.peer}`;
      conn.on('open', () => {
        this.conns.set(playerId, conn);
        this.onPeerCountChange?.(this.conns.size);
        this.safeSend(conn, { type: 'welcome', assignedId: playerId });
        const { layout, hash } = this.engine.getCurrentLayoutPayload();
        this.safeSend(conn, { type: 'layout', layout, hash });
      });

      conn.on('data', (raw) => {
        const msg = raw as HostInboundMsg;
        if (!msg || typeof msg !== 'object') return;
        switch (msg.type) {
          case 'join': {
            const joined = this.engine.addHumanPlayer(playerId, msg.name, msg.characterId);
            if (!joined) {
              conn.close();
              this.conns.delete(playerId);
              this.onPeerCountChange?.(this.conns.size);
            }
            break;
          }
          case 'input':
            this.engine.setInput(msg.input, playerId);
            break;
          case 'setCharacter':
            this.engine.setCharacter(msg.characterId, playerId);
            break;
          case 'setTrinkets':
            this.engine.setTrinkets(msg.trinkets, playerId);
            break;
          case 'ability':
            this.engine.activateAbility(playerId);
            break;
          case 'useItem':
            this.engine.useItem(msg.slotIndex, playerId);
            break;
          case 'skillCheckResult':
            this.engine.submitSkillCheck(msg.id, msg.result, playerId);
            break;
          case 'vote':
            this.engine.castVote(msg.perkId, playerId);
            break;
          case 'shopBuy':
            this.engine.buyShopItem(msg.itemId, playerId);
            break;
          case 'shopReady':
            this.engine.markShopReady(playerId);
            break;
          case 'returnLobby':
            this.engine.returnToLobby();
            break;
        }
      });

      const handleClose = () => {
        this.conns.delete(playerId);
        this.engine.removeHumanPlayer(playerId);
        this.onPeerCountChange?.(this.conns.size);
      };
      conn.on('close', handleClose);
      conn.on('error', handleClose);
    });

    this.peer.on('error', (err) => {
      onError(err?.message || 'WebRTC signaling error');
    });
  }

  private safeSend(conn: DataConnection, msg: PeerInboundMsg): void {
    try {
      if (conn.open) conn.send(msg);
    } catch {
      // Ignore closed channel write errors
    }
  }

  public broadcastSnapshot(snapshot: GameSnapshot): void {
    for (const conn of this.conns.values()) {
      this.safeSend(conn, { type: 'snapshot', snapshot });
    }
  }

  public broadcastLayout(layout: FloorLayout, hash: string): void {
    for (const conn of this.conns.values()) {
      this.safeSend(conn, { type: 'layout', layout, hash });
    }
  }

  public broadcastSound(sound: SoundEventPayload): void {
    for (const conn of this.conns.values()) {
      this.safeSend(conn, { type: 'sound', sound });
    }
  }

  public sendSkillCheck(targetPlayerId: string, prompt: SkillCheckPrompt): void {
    const conn = this.conns.get(targetPlayerId);
    if (conn) this.safeSend(conn, { type: 'skillCheck', prompt });
  }

  public sendPickupNotice(targetPlayerId: string, label: string): void {
    const conn = this.conns.get(targetPlayerId);
    if (conn) this.safeSend(conn, { type: 'pickupNotice', label });
  }

  public destroy(): void {
    for (const conn of this.conns.values()) {
      try {
        conn.close();
      } catch {
        // Ignore close errors
      }
    }
    this.conns.clear();
    try {
      this.peer.destroy();
    } catch {
      // Ignore destroy errors
    }
  }
}

export class WebRtcPeerClient {
  private peer: Peer;
  private conn: DataConnection | null = null;
  private timeoutId: number | null = null;
  private settled = false;

  constructor(
    roomCode: string,
    playerName: string,
    characterId: CharacterId,
    callbacks: {
      onConnected: (assignedId: string) => void;
      onMessage: (msg: PeerInboundMsg) => void;
      onError: (reason: string) => void;
      onClose: () => void;
    }
  ) {
    const cleanCode = roomCode.trim().toUpperCase();
    this.peer = new Peer();

    this.timeoutId = window.setTimeout(() => {
      if (!this.settled) {
        this.settled = true;
        this.destroy();
        callbacks.onError(
          `Timed out joining Room ${cleanCode}. Make sure the host still has the room open.`
        );
      }
    }, 10000);

    this.peer.on('open', () => {
      const conn = this.peer.connect(`ww-room-${cleanCode}`, { reliable: true });
      this.conn = conn;

      conn.on('open', () => {
        if (this.timeoutId !== null) {
          window.clearTimeout(this.timeoutId);
          this.timeoutId = null;
        }
        conn.send({
          type: 'join',
          name: playerName,
          characterId,
        } satisfies HostInboundMsg);
      });

      conn.on('data', (raw) => {
        const msg = raw as PeerInboundMsg;
        if (!msg || typeof msg !== 'object') return;
        if (msg.type === 'welcome' && !this.settled) {
          this.settled = true;
          callbacks.onConnected(msg.assignedId);
        }
        callbacks.onMessage(msg);
      });

      conn.on('close', () => {
        if (!this.settled) {
          this.settled = true;
          callbacks.onError(`Room ${cleanCode} closed.`);
        } else {
          callbacks.onClose();
        }
      });

      conn.on('error', (err) => {
        if (!this.settled) {
          this.settled = true;
          callbacks.onError(err?.message || `Failed to connect to Room ${cleanCode}.`);
        }
      });
    });

    this.peer.on('error', (err) => {
      if (this.timeoutId !== null) {
        window.clearTimeout(this.timeoutId);
        this.timeoutId = null;
      }
      if (!this.settled) {
        this.settled = true;
        callbacks.onError(
          err?.message?.includes('Could not connect to peer')
            ? `Room ${cleanCode} not found. Check the 4-letter code.`
            : err?.message || `Unable to join Room ${cleanCode}.`
        );
      }
    });
  }

  public send(msg: HostInboundMsg): void {
    try {
      if (this.conn && this.conn.open) {
        this.conn.send(msg);
      }
    } catch {
      // Ignore send errors on closing channel
    }
  }

  public destroy(): void {
    if (this.timeoutId !== null) {
      window.clearTimeout(this.timeoutId);
      this.timeoutId = null;
    }
    try {
      this.conn?.close();
    } catch {
      // Ignore
    }
    try {
      this.peer.destroy();
    } catch {
      // Ignore
    }
  }
}
