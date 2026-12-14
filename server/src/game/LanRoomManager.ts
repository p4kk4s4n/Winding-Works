import { Server, Socket } from 'socket.io';
import type {
  CharacterId,
  PerkCardId,
  PlayerInput,
  ShopItemId,
  TrinketId,
} from '../../../shared/types';
import { getLanIPv4Address } from '../utils/network';
import { GameEngine } from './GameEngine';

const ROOM_CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export class LanRoomManager {
  private io: Server;
  private port: number;
  private rooms: Map<string, GameEngine> = new Map();
  private socketRoom: Map<string, string> = new Map();
  private cleanupTimers: Map<string, NodeJS.Timeout> = new Map();

  constructor(io: Server, port: number) {
    this.io = io;
    this.port = port;
    this.getOrCreateMainRoom();
  }

  private getOrCreateMainRoom(): GameEngine {
    let main = this.rooms.get('MAIN');
    if (!main) {
      main = new GameEngine(this.io, 'MAIN');
      main.start();
      this.rooms.set('MAIN', main);
    }
    return main;
  }

  private generateCode(): string {
    for (let attempt = 0; attempt < 32; attempt++) {
      let code = '';
      for (let i = 0; i < 4; i++) {
        code += ROOM_CHARS[Math.floor(Math.random() * ROOM_CHARS.length)];
      }
      if (code !== 'MAIN' && !this.rooms.has(code)) {
        return code;
      }
    }
    return `R${Date.now().toString(36).slice(-3).toUpperCase()}`;
  }

  private buildShareUrl(roomCode: string): string {
    const ip = getLanIPv4Address();
    return roomCode === 'MAIN'
      ? `http://${ip}:${this.port}`
      : `http://${ip}:${this.port}/?room=${roomCode}`;
  }

  private cancelCleanupTimer(code: string): void {
    const t = this.cleanupTimers.get(code);
    if (t) {
      clearTimeout(t);
      this.cleanupTimers.delete(code);
    }
  }

  private scheduleRoomCleanupIfEmpty(code: string): void {
    if (code === 'MAIN') return;
    const engine = this.rooms.get(code);
    if (!engine || engine.getHumanCount() > 0) return;

    this.cancelCleanupTimer(code);
    const timer = setTimeout(() => {
      const current = this.rooms.get(code);
      if (current && current.getHumanCount() === 0) {
        current.stop();
        this.rooms.delete(code);
      }
      this.cleanupTimers.delete(code);
    }, 60000);
    this.cleanupTimers.set(code, timer);
  }

  private bindSocketToRoom(socket: Socket, targetCode: string): GameEngine {
    const prevCode = this.socketRoom.get(socket.id);
    if (prevCode && prevCode !== targetCode) {
      const prevEngine = this.rooms.get(prevCode);
      if (prevEngine) {
        socket.leave(prevEngine.roomKey);
        prevEngine.removePlayer(socket.id);
        this.scheduleRoomCleanupIfEmpty(prevCode);
      }
    }

    const engine = this.rooms.get(targetCode) ?? this.getOrCreateMainRoom();
    this.cancelCleanupTimer(targetCode);
    socket.join(engine.roomKey);
    this.socketRoom.set(socket.id, targetCode);
    return engine;
  }

  private getActiveEngine(socketId: string): GameEngine | undefined {
    const code = this.socketRoom.get(socketId);
    if (!code) return undefined;
    return this.rooms.get(code);
  }

  public registerSocket(socket: Socket): void {
    socket.on(
      'room:host',
      (payload: { name?: string; characterId?: CharacterId }) => {
        const code = this.generateCode();
        const engine = new GameEngine(this.io, code);
        engine.start();
        this.rooms.set(code, engine);

        this.bindSocketToRoom(socket, code);
        engine.joinPlayer(socket, payload);
        socket.emit('room:joined', {
          roomCode: code,
          shareUrl: this.buildShareUrl(code),
          isHost: true,
        });
      }
    );

    socket.on(
      'room:join',
      (payload: { roomCode?: string; name?: string; characterId?: CharacterId }) => {
        const code = (payload?.roomCode ?? '').trim().toUpperCase();
        const engine = this.rooms.get(code);
        if (!engine || code === 'MAIN') {
          socket.emit('room:error', {
            message: `Offline LAN Room "${code}" was not found on this Wi-Fi host.`,
          });
          return;
        }
        if (engine.isFullForNewHuman(socket.id)) {
          socket.emit('room:error', {
            message: `Room ${code} is full (4/4 players).`,
          });
          return;
        }
        this.bindSocketToRoom(socket, code);
        engine.joinPlayer(socket, payload);
        socket.emit('room:joined', {
          roomCode: code,
          shareUrl: this.buildShareUrl(code),
          isHost: false,
        });
      }
    );

    socket.on(
      'player:join',
      (payload: { name?: string; characterId?: CharacterId }) => {
        const existingCode = this.socketRoom.get(socket.id) ?? 'MAIN';
        const target = this.rooms.get(existingCode) ?? this.getOrCreateMainRoom();
        if (target.isFullForNewHuman(socket.id)) {
          socket.emit('room:error', {
            message: 'LAN Lobby is full (4/4 players). Host a new Room Code instead!',
          });
          return;
        }
        const bound = this.bindSocketToRoom(socket, target.roomCode);
        bound.joinPlayer(socket, payload);
      }
    );

    socket.on(
      'lobby:quickSolo',
      (payload: { name?: string; characterId?: CharacterId }) => {
        const target = this.getActiveEngine(socket.id) ?? this.getOrCreateMainRoom();
        if (target.isFullForNewHuman(socket.id)) {
          socket.emit('room:error', {
            message: 'LAN Lobby is full (4/4 players). Host a new Room Code instead!',
          });
          return;
        }
        const bound = this.bindSocketToRoom(socket, target.roomCode);
        bound.quickSolo(socket, payload);
      }
    );

    socket.on('player:setCharacter', (characterId: CharacterId) => {
      this.getActiveEngine(socket.id)?.setCharacter(socket.id, characterId);
    });

    socket.on('player:setTrinkets', (trinkets: TrinketId[]) => {
      this.getActiveEngine(socket.id)?.setTrinkets(socket.id, trinkets);
    });

    socket.on('lobby:setBots', (count: number) => {
      this.getActiveEngine(socket.id)?.setBots(count);
    });

    socket.on('player:input', (input: PlayerInput) => {
      this.getActiveEngine(socket.id)?.handleInput(socket.id, input);
    });

    socket.on('player:ability', () => {
      this.getActiveEngine(socket.id)?.handleAbility(socket.id);
    });

    socket.on('player:useItem', (slotIndex: number) => {
      this.getActiveEngine(socket.id)?.handleUseItem(socket.id, slotIndex);
    });

    socket.on(
      'player:skillCheckResult',
      (payload: { id: string; result: 'good' | 'perfect' | 'fail' }) => {
        this.getActiveEngine(socket.id)?.submitSkillCheck(socket.id, payload);
      }
    );

    socket.on('vote:cast', (perkId: PerkCardId) => {
      this.getActiveEngine(socket.id)?.castVote(socket.id, perkId);
    });

    socket.on('shop:buy', (itemId: ShopItemId) => {
      this.getActiveEngine(socket.id)?.buyItem(socket.id, itemId);
    });

    socket.on('shop:ready', () => {
      this.getActiveEngine(socket.id)?.readyShop(socket.id);
    });

    socket.on('game:returnLobby', () => {
      this.getActiveEngine(socket.id)?.returnLobby();
    });

    socket.on('disconnect', () => {
      const code = this.socketRoom.get(socket.id);
      if (!code) return;
      this.socketRoom.delete(socket.id);
      const engine = this.rooms.get(code);
      if (engine) {
        engine.removePlayer(socket.id);
        this.scheduleRoomCleanupIfEmpty(code);
      }
    });
  }
}
