import { Server, Socket } from 'socket.io';
import {
  CHARACTERS,
  CHARACTER_LIST,
  MAX_PARTY_SIZE,
  PERK_CARD_LIST,
  PLAYER_RADIUS,
  SHOP_ITEMS,
  SHOP_ITEM_LIST,
  TRINKETS,
  computeRunRewards,
  getCharacterMaxStamina,
  getLobbyLayout,
  getPlayerExtractionRate,
  getPlayerMoveSpeed,
  isPointInLift,
  resolveCircleGridCollision,
} from '../../../shared/gameData';
import type {
  CapsuleState,
  CardVoteState,
  CharacterId,
  DecoyState,
  DynamoCoreState,
  EnemyType,
  FloorLayout,
  FloorPickupState,
  GamePhase,
  GameSnapshot,
  PerkCardId,
  PlayerInput,
  PlayerState,
  RunStats,
  ShopItemId,
  ShopState,
  SkillCheckPrompt,
  SoundEventPayload,
  SteamZoneState,
  TrinketId,
} from '../../../shared/types';
import { BotMemory, computeBotInput } from './BotAI';
import { EnemyRuntime, createEnemyRuntime, updateEnemies } from './EnemyAI';
import { generateFloor } from './FloorGenerator';

interface InternalSkillCheck extends SkillCheckPrompt {
  playerId: string;
}

export class GameEngine {
  private io: Server;
  public readonly roomCode: string;
  public readonly roomKey: string;
  private tickCount = 0;
  private phase: GamePhase = 'lobby';
  private floor = 0;
  private isBlackout = false;
  private layout: FloorLayout = getLobbyLayout();
  private layoutHash = 'lobby-0';
  private players: Map<string, PlayerState> = new Map();
  private inputs: Map<string, PlayerInput> = new Map();
  private enemies: EnemyRuntime[] = [];
  private cores: DynamoCoreState[] = [];
  private capsules: CapsuleState[] = [];
  private pickups: FloorPickupState[] = [];
  private steamZones: SteamZoneState[] = [];
  private decoys: DecoyState[] = [];
  private activePerks: PerkCardId[] = [];
  private voteState: CardVoteState | null = null;
  private shopState: ShopState | null = null;
  private liftCountdown: number | null = null;
  private panicEndsAt: number | null = null;
  private vexPingUntil = 0;
  private hostId: string | null = null;
  private botCount = 1;
  private botMemories: Map<string, BotMemory> = new Map();
  private playerInvulnUntil: Map<string, number> = new Map();
  private nextSkillCheckAt: Map<string, number> = new Map();
  private pendingSkillChecks: Map<string, InternalSkillCheck> = new Map();
  private floorEncounteredTypes: Set<EnemyType> = new Set();
  private runStats: RunStats = {
    coresCompleted: 0,
    capsulesCollected: { jack: 0, hound: 0, marionette: 0 },
    floorsCleared: 0,
    sparkShardsEarned: 0,
    perfectSkillChecks: 0,
    encounters: { jack: 0, hound: 0, marionette: 0 },
    floorsClearedWithEnemy: { jack: 0, hound: 0, marionette: 0 },
  };
  private intervalHandle: NodeJS.Timeout | null = null;
  private lastTickTime = Date.now();

  constructor(io: Server, roomCode = 'MAIN') {
    this.io = io;
    this.roomCode = roomCode;
    this.roomKey = `room:${roomCode}`;
    this.syncBots();
  }

  public getHumanCount(): number {
    let count = 0;
    for (const p of this.players.values()) {
      if (!p.isBot) count++;
    }
    return count;
  }

  public isFullForNewHuman(socketId: string): boolean {
    return !this.players.has(socketId) && this.getHumanCount() >= MAX_PARTY_SIZE;
  }

  public start(): void {
    if (this.intervalHandle) return;
    this.lastTickTime = Date.now();
    this.intervalHandle = setInterval(() => this.step(), 50); // 20 Hz authoritative tick
  }

  public stop(): void {
    if (this.intervalHandle) {
      clearInterval(this.intervalHandle);
      this.intervalHandle = null;
    }
  }

  public joinPlayer(
    socket: Socket,
    payload?: { name?: string; characterId?: CharacterId }
  ): boolean {
    if (this.isFullForNewHuman(socket.id)) {
      return false;
    }
    const cleanName = (payload?.name ?? 'Tinker').trim().slice(0, 16) || 'Tinker';
    const charId: CharacterId =
      payload?.characterId && CHARACTERS[payload.characterId]
        ? payload.characterId
        : 'pip';

    if (!this.hostId) {
      this.hostId = socket.id;
    }

    const existing = this.players.get(socket.id);
    if (!existing) {
      const player = this.createPlayer(socket.id, cleanName, false, charId);
      // If joining mid-run, spawn alive only in lobby; mid-floor joins spectate until next floor
      if (this.phase !== 'lobby') {
        player.alive = false;
        player.animationState = 'dead';
      }
      this.players.set(socket.id, player);
      this.inputs.set(socket.id, {
        seq: 0,
        moveX: 0,
        moveZ: 0,
        sprint: false,
        crouch: false,
        yaw: 0,
        interacting: false,
      });
    }

    const maxBots = Math.max(0, MAX_PARTY_SIZE - this.getHumanCount());
    if (this.botCount > maxBots) {
      this.botCount = maxBots;
      this.syncBots();
    }

    socket.emit('game:layout', { layout: this.layout, hash: this.layoutHash });
    this.emitSnapshot();
    return true;
  }

  public quickSolo(
    socket: Socket,
    payload?: { name?: string; characterId?: CharacterId }
  ): boolean {
    if (this.isFullForNewHuman(socket.id)) {
      return false;
    }
    const cleanName = (payload?.name ?? 'Player 1').trim().slice(0, 16) || 'Player 1';
    const charId: CharacterId =
      payload?.characterId && CHARACTERS[payload.characterId]
        ? payload.characterId
        : 'pip';

    if (!this.hostId) this.hostId = socket.id;
    if (!this.players.has(socket.id)) {
      const player = this.createPlayer(socket.id, cleanName, false, charId);
      this.players.set(socket.id, player);
      this.inputs.set(socket.id, {
        seq: 0,
        moveX: 0,
        moveZ: 0,
        sprint: false,
        crouch: false,
        yaw: 0,
        interacting: false,
      });
    }

    const maxBots = Math.max(0, MAX_PARTY_SIZE - this.getHumanCount());
    if (this.phase === 'lobby') {
      this.botCount = Math.min(maxBots, Math.max(2, this.botCount));
      this.syncBots();
      this.startNewRun();
    } else {
      if (this.botCount > maxBots) {
        this.botCount = maxBots;
        this.syncBots();
      }
      socket.emit('game:layout', { layout: this.layout, hash: this.layoutHash });
      this.emitSnapshot();
    }
    return true;
  }

  public setCharacter(socketId: string, characterId: CharacterId): void {
    if (this.phase !== 'lobby') return;
    const player = this.players.get(socketId);
    if (!player || !CHARACTERS[characterId]) return;
    const def = CHARACTERS[characterId];
    player.characterId = characterId;
    player.maxHearts = def.hearts;
    player.hearts = def.hearts;
    player.maxStamina = getCharacterMaxStamina(
      characterId,
      player.trinkets,
      this.activePerks
    );
    player.stamina = player.maxStamina;
    player.lumaGlow = characterId === 'luma';
  }

  public setTrinkets(socketId: string, trinkets: TrinketId[]): void {
    if (this.phase !== 'lobby' || !Array.isArray(trinkets)) return;
    const player = this.players.get(socketId);
    if (!player) return;
    const unique = Array.from(new Set(trinkets))
      .filter((t) => Boolean(TRINKETS[t]))
      .slice(0, 2);
    player.trinkets = unique;
    player.maxStamina = getCharacterMaxStamina(
      player.characterId,
      unique,
      this.activePerks
    );
    player.stamina = player.maxStamina;
  }

  public setBots(count: number): void {
    if (this.phase !== 'lobby') return;
    const maxBots = Math.max(0, MAX_PARTY_SIZE - this.getHumanCount());
    this.botCount = Math.max(0, Math.min(maxBots, Math.floor(count)));
    this.syncBots();
  }

  public handleInput(socketId: string, input: PlayerInput): void {
    if (!this.players.has(socketId)) return;
    this.inputs.set(socketId, {
      seq: Number(input?.seq) || 0,
      moveX: Math.max(-1, Math.min(1, Number(input?.moveX) || 0)),
      moveZ: Math.max(-1, Math.min(1, Number(input?.moveZ) || 0)),
      sprint: Boolean(input?.sprint),
      crouch: Boolean(input?.crouch),
      yaw: Number(input?.yaw) || 0,
      interacting: Boolean(input?.interacting),
    });
  }

  public handleAbility(socketId: string): void {
    this.activateAbility(socketId);
  }

  public handleUseItem(socketId: string, slotIndex: number): void {
    this.useInventoryItem(socketId, slotIndex);
  }

  public submitSkillCheck(
    socketId: string,
    payload?: { id?: string; result?: 'good' | 'perfect' | 'fail' }
  ): void {
    if (!payload?.id || !payload?.result) return;
    this.handleSkillCheckResult(socketId, payload.id, payload.result);
  }

  public castVote(socketId: string, perkId: PerkCardId): void {
    if (this.phase !== 'intermission_vote' || !this.voteState) return;
    if (!this.voteState.options.includes(perkId)) return;
    this.voteState.votes[socketId] = perkId;
  }

  public buyItem(socketId: string, itemId: ShopItemId): void {
    this.buyShopItem(socketId, itemId);
  }

  public readyShop(socketId: string): void {
    if (this.phase !== 'intermission_shop' || !this.shopState) return;
    if (!this.shopState.readyPlayerIds.includes(socketId)) {
      this.shopState.readyPlayerIds.push(socketId);
    }
  }

  public returnLobby(): void {
    if (this.phase === 'gameover') {
      this.resetToLobby();
    }
  }

  public removePlayer(socketId: string): void {
    this.players.delete(socketId);
    this.inputs.delete(socketId);
    this.pendingSkillChecks.delete(socketId);
    if (this.hostId === socketId) {
      const nextHuman = Array.from(this.players.values()).find((p) => !p.isBot);
      this.hostId = nextHuman?.id ?? null;
    }
    const anyHumans = Array.from(this.players.values()).some((p) => !p.isBot);
    if (!anyHumans && this.phase !== 'lobby') {
      this.resetToLobby();
    }
  }

  public registerSocket(socket: Socket): void {
    socket.join(this.roomKey);
    socket.on('player:join', (payload: { name?: string; characterId?: CharacterId }) => {
      this.joinPlayer(socket, payload);
    });
    socket.on('lobby:quickSolo', (payload: { name?: string; characterId?: CharacterId }) => {
      this.quickSolo(socket, payload);
    });
    socket.on('player:setCharacter', (characterId: CharacterId) => {
      this.setCharacter(socket.id, characterId);
    });
    socket.on('player:setTrinkets', (trinkets: TrinketId[]) => {
      this.setTrinkets(socket.id, trinkets);
    });
    socket.on('lobby:setBots', (count: number) => {
      this.setBots(count);
    });
    socket.on('player:input', (input: PlayerInput) => {
      this.handleInput(socket.id, input);
    });
    socket.on('player:ability', () => {
      this.handleAbility(socket.id);
    });
    socket.on('player:useItem', (slotIndex: number) => {
      this.handleUseItem(socket.id, slotIndex);
    });
    socket.on(
      'player:skillCheckResult',
      (payload: { id: string; result: 'good' | 'perfect' | 'fail' }) => {
        this.submitSkillCheck(socket.id, payload);
      }
    );
    socket.on('vote:cast', (perkId: PerkCardId) => {
      this.castVote(socket.id, perkId);
    });
    socket.on('shop:buy', (itemId: ShopItemId) => {
      this.buyItem(socket.id, itemId);
    });
    socket.on('shop:ready', () => {
      this.readyShop(socket.id);
    });
    socket.on('game:returnLobby', () => {
      this.returnLobby();
    });
    socket.on('disconnect', () => {
      this.removePlayer(socket.id);
    });
  }

  private createPlayer(
    id: string,
    name: string,
    isBot: boolean,
    characterId: CharacterId
  ): PlayerState {
    const def = CHARACTERS[characterId];
    const maxStamina = getCharacterMaxStamina(characterId, [], this.activePerks);
    const jitterX = (Math.random() - 0.5) * 2.4;
    const jitterZ = (Math.random() - 0.5) * 2.4;
    return {
      id,
      name,
      isBot,
      characterId,
      trinkets: [],
      x: this.layout.spawnPoint.x + jitterX,
      z: this.layout.spawnPoint.z + jitterZ,
      yaw: 0,
      vx: 0,
      vz: 0,
      hearts: def.hearts,
      maxHearts: def.hearts,
      stamina: maxStamina,
      maxStamina,
      isSprinting: false,
      isCrouching: false,
      exhaustedUntil: 0,
      staminaRegenBlockedUntil: 0,
      isExtracting: false,
      extractingCoreId: null,
      alive: true,
      inLift: false,
      brassTokens: 20,
      abilityCooldown: 0,
      abilityActiveUntil: 0,
      lumaGlow: characterId === 'luma',
      hitFlashUntil: 0,
      speedBoostUntil: 0,
      inventory: [null, null, null],
      animationState: 'idle',
    };
  }

  private syncBots(): void {
    // Remove excess bots
    for (const [id, p] of this.players.entries()) {
      if (p.isBot) {
        const idx = Number(id.replace('bot-', ''));
        if (idx > this.botCount) {
          this.players.delete(id);
          this.inputs.delete(id);
          this.botMemories.delete(id);
        }
      }
    }

    const usedChars = new Set(
      Array.from(this.players.values()).map((p) => p.characterId)
    );
    const botNames = ['Sprocket', 'Pippin', 'Cogsworth'];

    for (let i = 1; i <= this.botCount; i++) {
      const botId = `bot-${i}`;
      if (this.players.has(botId)) continue;
      const availableChar =
        CHARACTER_LIST.find((c) => !usedChars.has(c.id))?.id ??
        CHARACTER_LIST[i % CHARACTER_LIST.length].id;
      usedChars.add(availableChar);
      const bot = this.createPlayer(botId, botNames[i - 1] ?? `Bot ${i}`, true, availableChar);
      bot.trinkets = ['winding_key', 'velvet_slippers'];
      bot.maxStamina = getCharacterMaxStamina(bot.characterId, bot.trinkets, []);
      bot.stamina = bot.maxStamina;
      this.players.set(botId, bot);
      this.botMemories.set(botId, {
        nextSkillCheckAt: Date.now() + 5000,
        wanderTarget: null,
      });
    }
  }

  private step(): void {
    const now = Date.now();
    const dt = Math.min(0.1, (now - this.lastTickTime) / 1000);
    this.lastTickTime = now;
    this.tickCount++;

    // Expire transient zones & decoys
    this.steamZones = this.steamZones.filter((s) => s.expiresAt > now);
    this.decoys = this.decoys.filter((d) => d.expiresAt > now);

    // Update cooldowns & movement for all players and bots
    for (const player of this.players.values()) {
      if (player.abilityCooldown > 0) {
        player.abilityCooldown = Math.max(0, player.abilityCooldown - dt);
      }

      if (player.isBot && (this.phase === 'lobby' || this.phase === 'playing' || this.phase === 'panic')) {
        const mem = this.botMemories.get(player.id) ?? {
          nextSkillCheckAt: now + 5000,
          wanderTarget: null,
        };
        this.botMemories.set(player.id, mem);
        const { input, skillCheckOutcome } = computeBotInput(
          player,
          mem,
          this.phase,
          this.layout,
          this.cores,
          this.enemies,
          now
        );
        this.inputs.set(player.id, input);
        if (skillCheckOutcome !== 'none' && player.extractingCoreId) {
          this.applySkillCheckOutcome(player, player.extractingCoreId, skillCheckOutcome, now);
        }
      }

      this.stepPlayer(player, dt, now);
    }

    if (this.phase === 'lobby') {
      this.stepLobby(dt);
    } else if (this.phase === 'playing' || this.phase === 'panic') {
      this.stepFloor(dt, now);
    } else if (this.phase === 'intermission_vote') {
      this.stepVote(now);
    } else if (this.phase === 'intermission_shop') {
      this.stepShop(now);
    }

    this.emitSnapshot(now);
  }

  private stepPlayer(player: PlayerState, dt: number, now: number): void {
    if (!player.alive) {
      player.vx = 0;
      player.vz = 0;
      player.isExtracting = false;
      player.extractingCoreId = null;
      player.animationState = 'dead';
      return;
    }

    const input = this.inputs.get(player.id) ?? {
      seq: 0,
      moveX: 0,
      moveZ: 0,
      sprint: false,
      crouch: false,
      yaw: player.yaw,
      interacting: false,
    };

    const mag = Math.hypot(input.moveX, input.moveZ);
    const moving = mag > 0.08;
    const isCrouching = Boolean(input.crouch && !input.interacting);
    const canSprint =
      moving &&
      input.sprint &&
      !isCrouching &&
      player.stamina > 0 &&
      now >= player.exhaustedUntil;
    player.isSprinting = canSprint;
    player.isCrouching = isCrouching;

    // Responsive Stamina drain, 0.6s regen delay, 1.5s winded lockout if emptied
    if (canSprint) {
      player.stamina = Math.max(0, player.stamina - 22 * dt);
      player.staminaRegenBlockedUntil = now + 600;
      if (player.stamina <= 0) {
        player.exhaustedUntil = now + 1500;
      }
    } else if (now >= player.staminaRegenBlockedUntil) {
      let regenMult = moving && !isCrouching ? 1 : 1.25;
      for (const t of player.trinkets) {
        regenMult += TRINKETS[t]?.staminaRegenBonus ?? 0;
      }
      if (this.activePerks.includes('second_wind')) regenMult += 0.15;
      if (this.activePerks.includes('reinforced_springs')) regenMult += 0.2;
      const soraAura = Array.from(this.players.values()).some(
        (other) =>
          other.alive &&
          other.characterId === 'sora' &&
          other.abilityActiveUntil > now &&
          Math.hypot(other.x - player.x, other.z - player.z) <= 10
      );
      if (soraAura) regenMult += 0.65;
      player.stamina = Math.min(player.maxStamina, player.stamina + 16 * regenMult * dt);
    }

    // Movement & collision
    if (moving) {
      const nx = input.moveX / Math.max(1, mag);
      const nz = input.moveZ / Math.max(1, mag);
      const speed = getPlayerMoveSpeed(player, canSprint, isCrouching, this.activePerks, now);
      player.vx = nx * speed;
      player.vz = nz * speed;

      const liftClosed = this.phase === 'playing';
      const resolved = resolveCircleGridCollision(
        player.x + player.vx * dt,
        player.z + player.vz * dt,
        PLAYER_RADIUS,
        this.layout,
        liftClosed
      );
      player.x = resolved.x;
      player.z = resolved.z;
      player.yaw = Math.atan2(nx, nz);
    } else {
      player.vx = 0;
      player.vz = 0;
    }

    player.inLift = isPointInLift(player.x, player.z, this.layout);

    // Auto-collect Floor Pickups during Playing & Panic phases
    if (this.phase === 'playing' || this.phase === 'panic') {
      for (const pickup of this.pickups) {
        if (pickup.collected) continue;
        if (Math.hypot(pickup.x - player.x, pickup.z - player.z) < 1.35) {
          pickup.collected = true;
          let label = 'Pickup';
          if (pickup.type === 'oil_drop') {
            player.stamina = Math.min(
              player.maxStamina,
              player.stamina + player.maxStamina * 0.45
            );
            player.exhaustedUntil = 0;
            label = 'Oil Can: +45% Stamina!';
          } else if (pickup.type === 'spark_battery') {
            player.stamina = player.maxStamina;
            player.exhaustedUntil = 0;
            player.speedBoostUntil = Math.max(player.speedBoostUntil, now + 3500);
            label = 'Spark Battery: Full Stamina + Speed Boost!';
          } else if (pickup.type === 'bandage_spool') {
            if (player.hearts < player.maxHearts) {
              player.hearts += 1;
              label = 'Bandage Ribbon: +1 Heart!';
            } else {
              player.brassTokens += 20;
              label = 'Bandage Ribbon: +20 Brass!';
            }
          }
          this.emitSound({ type: 'pickup', x: pickup.x, z: pickup.z });
          if (!player.isBot) {
            this.io.to(player.id).emit('game:pickupNotice', { label });
          }
        }
      }
    }

    // Core Extraction & Capsule collection during Playing phase
    player.isExtracting = false;
    player.extractingCoreId = null;

    if (this.phase === 'playing') {
      // Auto-collect Research Capsules on walkover
      for (const cap of this.capsules) {
        if (cap.collected) continue;
        if (Math.hypot(cap.x - player.x, cap.z - player.z) < 1.35) {
          cap.collected = true;
          this.runStats.capsulesCollected[cap.enemyType] =
            (this.runStats.capsulesCollected[cap.enemyType] ?? 0) + 1;
          const brassMult = player.trinkets.includes('brass_pocket_charm') ? 1.25 : 1;
          player.brassTokens += Math.round(12 * brassMult);
          this.emitSound({ type: 'capsule', x: cap.x, z: cap.z });
        }
      }

      // Extract nearest incomplete Core when holding Interact and not sprinting fast
      if (input.interacting && !moving) {
        for (const core of this.cores) {
          if (core.completed) continue;
          if (Math.hypot(core.x - player.x, core.z - player.z) <= 2.45) {
            player.isExtracting = true;
            player.extractingCoreId = core.id;
            player.yaw = Math.atan2(core.x - player.x, core.z - player.z);
            break;
          }
        }
      }

      if (!player.isExtracting) {
        this.pendingSkillChecks.delete(player.id);
      } else if (!player.isBot && !this.pendingSkillChecks.has(player.id)) {
        const nextAt = this.nextSkillCheckAt.get(player.id) ?? 0;
        if (nextAt === 0) {
          this.nextSkillCheckAt.set(player.id, now + 3800 + Math.random() * 2500);
        } else if (now >= nextAt) {
          this.triggerSkillCheckForPlayer(player, now);
        }
      }
    }

    if (player.hitFlashUntil > now) {
      player.animationState = 'hit';
    } else if (player.isExtracting) {
      player.animationState = 'extract';
    } else if (moving) {
      player.animationState = canSprint ? 'sprint' : 'walk';
    } else {
      player.animationState = 'idle';
    }
  }

  private stepLobby(dt: number): void {
    const humans = Array.from(this.players.values()).filter((p) => !p.isBot);
    if (humans.length === 0) {
      this.liftCountdown = null;
      return;
    }

    const anyHumanInLift = humans.some((p) => p.inLift);
    const allHumansInLift = humans.every((p) => p.inLift);

    if (anyHumanInLift) {
      if (this.liftCountdown === null) {
        this.liftCountdown = 15;
        this.emitSound({ type: 'lift_bell' });
      }
      if (allHumansInLift && this.liftCountdown > 3) {
        this.liftCountdown = 3;
      }
      this.liftCountdown = Math.max(0, this.liftCountdown - dt);
      if (this.liftCountdown <= 0) {
        this.startNewRun();
      }
    } else {
      this.liftCountdown = null;
    }
  }

  private startNewRun(): void {
    this.floor = 0;
    this.activePerks = [];
    this.runStats = {
      coresCompleted: 0,
      capsulesCollected: { jack: 0, hound: 0, marionette: 0 },
      floorsCleared: 0,
      sparkShardsEarned: 0,
      perfectSkillChecks: 0,
      encounters: { jack: 0, hound: 0, marionette: 0 },
      floorsClearedWithEnemy: { jack: 0, hound: 0, marionette: 0 },
    };

    for (const player of this.players.values()) {
      const def = CHARACTERS[player.characterId];
      player.maxHearts = def.hearts;
      player.hearts = def.hearts;
      player.maxStamina = getCharacterMaxStamina(
        player.characterId,
        player.trinkets,
        this.activePerks
      );
      player.stamina = player.maxStamina;
      player.alive = true;
      player.brassTokens = 25;
      player.abilityCooldown = 0;
      player.abilityActiveUntil = 0;
      player.inventory = [null, null, null];
    }

    this.advanceToNextFloor();
  }

  private advanceToNextFloor(): void {
    this.floor += 1;
    const blackoutChance =
      this.floor >= 3 ? Math.min(0.35, 0.1 + (this.floor - 3) * 0.05) : 0;
    this.isBlackout = Math.random() < blackoutChance;

    const generated = generateFloor(this.floor);
    this.layout = generated.layout;
    this.layoutHash = `floor-${this.floor}-${Date.now()}`;
    this.cores = generated.cores;
    if (this.activePerks.includes('overcharged_coils') && this.cores[0]) {
      this.cores[0].progress = 20;
    }
    this.capsules = generated.capsules;
    this.pickups = generated.pickups;
    this.steamZones = [];
    this.decoys = [];
    this.enemies = generated.enemySpawns.map((s, idx) =>
      createEnemyRuntime(`enemy-${idx + 1}`, s.type, s.x, s.z, s.patrolPoints)
    );

    this.phase = 'playing';
    this.liftCountdown = null;
    this.panicEndsAt = null;
    this.voteState = null;
    this.shopState = null;
    this.pendingSkillChecks.clear();
    this.nextSkillCheckAt.clear();
    this.floorEncounteredTypes.clear();

    // Place all living players inside the Service Lift staging area
    let idx = 0;
    for (const player of this.players.values()) {
      if (!player.alive) continue;
      const offsetCol = (idx % 3) - 1;
      const offsetRow = Math.floor(idx / 3);
      player.x = this.layout.spawnPoint.x + offsetCol * 1.4;
      player.z = this.layout.spawnPoint.z + offsetRow * 1.2;
      player.yaw = 0;
      player.inLift = false;
      player.isExtracting = false;
      player.extractingCoreId = null;
      idx++;
    }

    this.io.to(this.roomKey).emit('game:layout', { layout: this.layout, hash: this.layoutHash });
    this.emitSound({ type: 'lift_bell' });
  }

  private stepFloor(dt: number, now: number): void {
    // Update Core progress from extracting players
    if (this.phase === 'playing') {
      for (const core of this.cores) {
        core.activePlayerIds = [];
      }

      for (const player of this.players.values()) {
        if (!player.alive || !player.isExtracting || !player.extractingCoreId) continue;
        const core = this.cores.find((c) => c.id === player.extractingCoreId);
        if (!core || core.completed) continue;

        core.activePlayerIds.push(player.id);
        const rate = getPlayerExtractionRate(player, this.activePerks, now);
        core.progress = Math.min(100, core.progress + rate * dt);

        if (core.progress >= 100 && !core.completed) {
          this.completeCore(core);
        }
      }

      // Check if all Cores completed -> trigger 30s Panic Mode
      if (this.cores.length > 0 && this.cores.every((c) => c.completed)) {
        const extraSec = this.activePerks.includes('lift_delay') ? 10 : 0;
        this.phase = 'panic';
        this.panicEndsAt = now + (30 + extraSec) * 1000;
        this.pendingSkillChecks.clear();
        this.emitSound({ type: 'panic' });
      }
    }

    // Update Unraveled enemy AI
    updateEnemies(
      this.enemies,
      Array.from(this.players.values()),
      this.layout,
      this.steamZones,
      this.decoys,
      this.activePerks,
      this.phase,
      dt,
      now,
      this.playerInvulnUntil,
      (snd) => this.emitSound(snd)
    );

    // Track enemy chase encounters once per enemy type per floor
    for (const enemy of this.enemies) {
      if (
        enemy.state === 'chase' &&
        enemy.targetId &&
        !this.floorEncounteredTypes.has(enemy.type)
      ) {
        const target = this.players.get(enemy.targetId);
        if (target && !target.isBot) {
          this.floorEncounteredTypes.add(enemy.type);
          this.runStats.encounters[enemy.type] =
            (this.runStats.encounters[enemy.type] ?? 0) + 1;
        }
      }
    }

    // Check total party wipe
    const livingPlayers = Array.from(this.players.values()).filter((p) => p.alive);
    if (livingPlayers.length === 0) {
      this.finishGameOver();
      return;
    }

    // Panic Mode countdown or early completion if everyone is inside the Lift
    if (this.phase === 'panic' && this.panicEndsAt !== null) {
      const allLivingInLift = livingPlayers.every((p) => p.inLift);
      if (now >= this.panicEndsAt || allLivingInLift) {
        this.closeServiceLift();
      }
    }
  }

  private completeCore(core: DynamoCoreState): void {
    core.completed = true;
    core.progress = 100;
    core.activePlayerIds = [];
    this.runStats.coresCompleted += 1;

    const goldenBonus = this.activePerks.includes('golden_cogs') ? 20 : 0;
    for (const p of this.players.values()) {
      if (!p.alive) continue;
      const mult = p.trinkets.includes('brass_pocket_charm') ? 1.25 : 1;
      p.brassTokens += Math.round((25 + goldenBonus) * mult);
      if (p.extractingCoreId === core.id) {
        p.isExtracting = false;
        p.extractingCoreId = null;
        this.pendingSkillChecks.delete(p.id);
      }
    }
    this.emitSound({ type: 'core_done', x: core.x, z: core.z });
  }

  private closeServiceLift(): void {
    this.emitSound({ type: 'lift_bell' });

    // Players left outside when the brass gates shut are eliminated
    for (const player of this.players.values()) {
      if (player.alive && !player.inLift) {
        player.alive = false;
        player.animationState = 'dead';
      }
    }

    const survivors = Array.from(this.players.values()).filter((p) => p.alive);
    if (survivors.length === 0) {
      this.finishGameOver();
      return;
    }

    this.runStats.floorsCleared += 1;
    const seenOnFloor = new Set(this.enemies.map((e) => e.type));
    for (const t of seenOnFloor) {
      this.runStats.floorsClearedWithEnemy[t] =
        (this.runStats.floorsClearedWithEnemy[t] ?? 0) + 1;
    }
    this.runStats.sparkShardsEarned = computeRunRewards(this.runStats, {
      jack: 0,
      hound: 0,
      marionette: 0,
    }).baseShards;

    // Odd floors: Team Card Vote; Even floors: Clockmaker's Lift Shop
    if (this.floor % 2 === 1) {
      const available = PERK_CARD_LIST.filter((c) => !this.activePerks.includes(c.id));
      const pool = available.length >= 3 ? available : PERK_CARD_LIST;
      const shuffled = [...pool].sort(() => Math.random() - 0.5).slice(0, 3);
      this.voteState = {
        options: shuffled.map((c) => c.id),
        votes: {},
        endsAt: Date.now() + 15000,
      };
      this.phase = 'intermission_vote';
    } else {
      this.shopState = {
        items: SHOP_ITEM_LIST.map((i) => i.id),
        endsAt: Date.now() + 20000,
        readyPlayerIds: [],
      };
      this.phase = 'intermission_shop';
    }
  }

  private stepVote(now: number): void {
    if (!this.voteState) return;
    const livingHumans = Array.from(this.players.values()).filter(
      (p) => !p.isBot && p.alive
    );
    const allVoted =
      livingHumans.length > 0 &&
      livingHumans.every((p) => Boolean(this.voteState?.votes[p.id]));

    if (now >= this.voteState.endsAt || allVoted) {
      const counts = new Map<PerkCardId, number>();
      for (const opt of this.voteState.options) counts.set(opt, 0);
      for (const v of Object.values(this.voteState.votes)) {
        counts.set(v, (counts.get(v) ?? 0) + 1);
      }
      let winner = this.voteState.options[0];
      let best = -1;
      for (const [opt, c] of counts.entries()) {
        if (c > best) {
          best = c;
          winner = opt;
        }
      }
      if (!this.activePerks.includes(winner)) {
        this.activePerks.push(winner);
      }
      if (winner === 'second_wind') {
        for (const p of this.players.values()) {
          if (p.alive) p.hearts = Math.min(p.maxHearts, p.hearts + 1);
        }
      }
      if (winner === 'backup_battery') {
        for (const p of this.players.values()) {
          p.maxStamina = getCharacterMaxStamina(
            p.characterId,
            p.trinkets,
            this.activePerks
          );
          p.stamina = p.maxStamina;
        }
      }
      this.advanceToNextFloor();
    }
  }

  private stepShop(now: number): void {
    if (!this.shopState) return;
    const livingHumans = Array.from(this.players.values()).filter(
      (p) => !p.isBot && p.alive
    );
    const allReady =
      livingHumans.length > 0 &&
      livingHumans.every((p) => this.shopState?.readyPlayerIds.includes(p.id));

    if (now >= this.shopState.endsAt || allReady) {
      this.advanceToNextFloor();
    }
  }

  private buyShopItem(playerId: string, itemId: ShopItemId): void {
    if (this.phase !== 'intermission_shop') return;
    const player = this.players.get(playerId);
    const item = SHOP_ITEMS[itemId];
    if (!player || !player.alive || !item) return;
    if (player.brassTokens < item.cost) return;

    const emptySlot = player.inventory.findIndex((s) => s === null);
    if (emptySlot === -1) return;

    player.brassTokens -= item.cost;
    player.inventory[emptySlot] = itemId;
    this.emitSound({ type: 'tick' });
  }

  private useInventoryItem(playerId: string, slotIndex: number): void {
    if (this.phase !== 'playing' && this.phase !== 'panic') return;
    const player = this.players.get(playerId);
    if (!player || !player.alive) return;
    const itemId = player.inventory[slotIndex];
    if (!itemId) return;

    const now = Date.now();
    if (itemId === 'oil_can') {
      player.stamina = player.maxStamina;
    } else if (itemId === 'bandage_ribbon') {
      if (player.hearts >= player.maxHearts) return;
      player.hearts = Math.min(player.maxHearts, player.hearts + 1);
    } else if (itemId === 'wind_up_decoy') {
      this.decoys.push({
        id: `decoy-${now}-${Math.random()}`,
        x: player.x,
        z: player.z,
        expiresAt: now + 7000,
      });
    } else if (itemId === 'spark_soda') {
      player.speedBoostUntil = now + 6000;
    }

    player.inventory[slotIndex] = null;
    this.emitSound({ type: 'ability', x: player.x, z: player.z });
  }

  private activateAbility(playerId: string): void {
    if (this.phase !== 'playing' && this.phase !== 'panic') return;
    const player = this.players.get(playerId);
    if (!player || !player.alive) return;
    const def = CHARACTERS[player.characterId];
    if (def.abilityType === 'passive' || player.abilityCooldown > 0) return;

    const now = Date.now();
    let cdMult = 1;
    if (player.trinkets.includes('clockwork_spring')) cdMult -= 0.15;
    if (this.activePerks.includes('tinkers_blessing')) cdMult -= 0.15;

    switch (player.characterId) {
      case 'bram':
        player.abilityActiveUntil = now + 8000;
        break;
      case 'kiki':
        player.abilityActiveUntil = now + 4000;
        player.speedBoostUntil = now + 4000;
        break;
      case 'luma':
        player.lumaGlow = !player.lumaGlow;
        break;
      case 'mochi': {
        if (player.brassTokens < 50) return;
        let injuredTarget: PlayerState | null = null;
        let bestDist = Infinity;
        for (const other of this.players.values()) {
          if (!other.alive || other.hearts >= other.maxHearts) continue;
          const d = Math.hypot(other.x - player.x, other.z - player.z);
          if (d < bestDist) {
            bestDist = d;
            injuredTarget = other;
          }
        }
        if (!injuredTarget) return;
        player.brassTokens -= 50;
        injuredTarget.hearts = Math.min(injuredTarget.maxHearts, injuredTarget.hearts + 1);
        player.abilityActiveUntil = now + 1500;
        break;
      }
      case 'gordo':
        this.steamZones.push({
          id: `steam-${now}-${Math.random()}`,
          x: player.x,
          z: player.z,
          radius: 3.4,
          expiresAt: now + 5000,
        });
        player.abilityActiveUntil = now + 5000;
        break;
      case 'sora':
        player.abilityActiveUntil = now + 10000;
        break;
      case 'vex':
        this.vexPingUntil = now + 6000;
        player.abilityActiveUntil = now + 6000;
        break;
      default:
        break;
    }

    player.abilityCooldown = def.abilityCooldownSec * Math.max(0.5, cdMult);
    this.emitSound({ type: 'ability', x: player.x, z: player.z });
  }

  private triggerSkillCheckForPlayer(player: PlayerState, now: number): void {
    if (!player.extractingCoreId) return;
    const def = CHARACTERS[player.characterId];
    let zoneMult = 1 + (def.stars.skill - 3) * 0.14;
    if (player.trinkets.includes('magnifying_loupe')) zoneMult += 0.18;
    if (this.activePerks.includes('quick_hands')) zoneMult += 0.2;

    const soraBuff = Array.from(this.players.values()).some(
      (other) =>
        other.alive &&
        other.characterId === 'sora' &&
        other.abilityActiveUntil > now &&
        Math.hypot(other.x - player.x, other.z - player.z) <= 10
    );
    if (soraBuff) zoneMult += 0.35;

    const safeSize = Math.min(0.42, Math.max(0.14, 0.22 * zoneMult));
    const safeStart = 0.28 + Math.random() * (0.72 - safeSize - 0.1);
    const perfectSize = Math.min(0.09, safeSize * 0.32);
    const perfectStart = safeStart + safeSize - perfectSize;

    const prompt: InternalSkillCheck = {
      id: `sc-${now}-${Math.random().toString(36).slice(2, 7)}`,
      playerId: player.id,
      coreId: player.extractingCoreId,
      startedAt: now,
      durationMs: 1450,
      safeStart,
      safeSize,
      perfectStart,
      perfectSize,
    };

    this.pendingSkillChecks.set(player.id, prompt);
    this.nextSkillCheckAt.set(player.id, now + 5400 + Math.random() * 2800);
    this.io.to(player.id).emit('game:skillCheck', prompt);
  }

  private handleSkillCheckResult(
    playerId: string,
    promptId: string,
    result: 'good' | 'perfect' | 'fail'
  ): void {
    const player = this.players.get(playerId);
    const prompt = this.pendingSkillChecks.get(playerId);
    if (!player || !prompt || prompt.id !== promptId) return;
    this.pendingSkillChecks.delete(playerId);
    this.applySkillCheckOutcome(player, prompt.coreId, result, Date.now());
  }

  private applySkillCheckOutcome(
    player: PlayerState,
    coreId: string,
    result: 'good' | 'perfect' | 'fail',
    now: number
  ): void {
    const core = this.cores.find((c) => c.id === coreId);
    if (!core || core.completed) return;

    if (result === 'perfect') {
      const extra = this.activePerks.includes('extra_fuse') ? 6 : 0;
      core.progress = Math.min(100, core.progress + 10 + extra);
      player.brassTokens += 10;
      if (!player.isBot) {
        this.runStats.perfectSkillChecks += 1;
      }
      this.emitSound({ type: 'skill_perfect', x: core.x, z: core.z });
    } else if (result === 'good') {
      core.progress = Math.min(100, core.progress + 3);
      this.emitSound({ type: 'skill_good', x: core.x, z: core.z });
    } else {
      core.progress = Math.max(0, core.progress - 8);
      this.emitSound({ type: 'skill_fail', x: core.x, z: core.z });
      // Alert nearby Unraveled enemies to investigate failed Skill Check spark
      for (const enemy of this.enemies) {
        if (Math.hypot(enemy.x - core.x, enemy.z - core.z) <= 22) {
          enemy.state = 'investigate';
          enemy.investigatePos = { x: core.x, z: core.z };
          enemy.alertUntil = now + 4000;
        }
      }
    }

    if (core.progress >= 100 && !core.completed) {
      this.completeCore(core);
    }
  }

  private finishGameOver(): void {
    this.phase = 'gameover';
    this.runStats.sparkShardsEarned = computeRunRewards(this.runStats, {
      jack: 0,
      hound: 0,
      marionette: 0,
    }).baseShards;
    this.pendingSkillChecks.clear();
  }

  private resetToLobby(): void {
    this.phase = 'lobby';
    this.floor = 0;
    this.isBlackout = false;
    this.layout = getLobbyLayout();
    this.layoutHash = `lobby-${Date.now()}`;
    this.enemies = [];
    this.cores = [];
    this.capsules = [];
    this.pickups = [];
    this.steamZones = [];
    this.decoys = [];
    this.activePerks = [];
    this.voteState = null;
    this.shopState = null;
    this.liftCountdown = null;
    this.panicEndsAt = null;
    this.vexPingUntil = 0;

    for (const p of this.players.values()) {
      const def = CHARACTERS[p.characterId];
      p.maxHearts = def.hearts;
      p.hearts = def.hearts;
      p.maxStamina = getCharacterMaxStamina(p.characterId, p.trinkets, []);
      p.stamina = p.maxStamina;
      p.isCrouching = false;
      p.exhaustedUntil = 0;
      p.staminaRegenBlockedUntil = 0;
      p.alive = true;
      p.inLift = false;
      p.x = this.layout.spawnPoint.x + (Math.random() - 0.5) * 2.4;
      p.z = this.layout.spawnPoint.z + (Math.random() - 0.5) * 2.4;
      p.abilityCooldown = 0;
      p.abilityActiveUntil = 0;
      p.inventory = [null, null, null];
      p.animationState = 'idle';
    }

    this.io.to(this.roomKey).emit('game:layout', { layout: this.layout, hash: this.layoutHash });
    this.emitSnapshot();
  }

  private emitSound(sound: SoundEventPayload): void {
    this.io.to(this.roomKey).emit('game:sound', sound);
  }

  private emitSnapshot(now = Date.now()): void {
    const snapshot: GameSnapshot = {
      tick: this.tickCount,
      serverTime: now,
      phase: this.phase,
      floor: this.floor,
      isBlackout: this.isBlackout,
      liftCountdown: this.liftCountdown,
      panicEndsAt: this.panicEndsAt,
      players: Array.from(this.players.values()),
      enemies: this.enemies.map((e) => ({
        id: e.id,
        type: e.type,
        x: e.x,
        z: e.z,
        yaw: e.yaw,
        state: e.state,
        targetId: e.targetId,
        speed: e.speed,
        alertUntil: e.alertUntil,
      })),
      cores: this.cores,
      capsules: this.capsules,
      pickups: this.pickups,
      steamZones: this.steamZones,
      decoys: this.decoys,
      activePerks: this.activePerks,
      voteState: this.voteState,
      shopState: this.shopState,
      vexPingUntil: this.vexPingUntil,
      floorLayoutHash: this.layoutHash,
      hostId: this.hostId,
      botCount: this.botCount,
      runStats: this.runStats,
    };
    this.io.to(this.roomKey).emit('game:snapshot', snapshot);
  }
}
