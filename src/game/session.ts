import { hashString, mulberry32, pickIndex, shuffle } from "../core/rng";
import { similarAksharas } from "../data/akshara";
import { collectibleLetters } from "../data/loader";
import type { Lexicon, LexiconWord, WorldDef } from "../data/schema";
import { birdHitbox, circleOverlap, circleRectOverlap, type Rect } from "./collision";
import {
  breakCombo,
  collectLetter,
  completeWord,
  createScore,
  type ScoreState,
} from "./scoring";

export type GameMode = "journey" | "endless" | "practice" | "daily" | "quiz";

export interface Orb {
  letter: string;
  x: number;
  y: number;
  r: number;
  taken: boolean;
  correct: boolean;
}

export interface Gate {
  x: number;
  width: number;
  gapY: number;
  gapH: number;
  orbs: Orb[];
  passed: boolean;
  needed: string;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  max: number;
  color: string;
  size: number;
}

export interface SessionConfig {
  mode: GameMode;
  words: LexiconWord[];
  world: WorldDef;
  seed: string;
  practiceSafe: boolean;
  worldW?: number;
  worldH?: number;
}

export type SessionEvent =
  | { type: "flap" }
  | { type: "collect"; letter: string }
  | { type: "wrong"; letter: string }
  | { type: "word"; word: LexiconWord }
  | { type: "crash" }
  | { type: "complete-run" };

export const WORLD_W = 960;
export const WORLD_H = 540;
export const BIRD_W = 54;
export const BIRD_H = 40;

export function worldSizeForViewport(cssW: number, cssH: number): { worldW: number; worldH: number } {
  if (cssH >= cssW) {
    const worldW = 540;
    const worldH = Math.round(worldW * (cssH / Math.max(cssW, 1)));
    return { worldW, worldH: Math.max(780, Math.min(1280, worldH)) };
  }
  const worldH = 540;
  const worldW = Math.round(worldH * (cssW / Math.max(cssH, 1)));
  return { worldW: Math.max(860, Math.min(1280, worldW)), worldH };
}

export class GameSession {
  readonly mode: GameMode;
  readonly world: WorldDef;
  readonly rng: () => number;
  words: LexiconWord[];
  wordIndex = 0;
  letterIndex = 0;
  collected: string[] = [];
  birdX = 168;
  birdY = WORLD_H / 2;
  worldW = WORLD_W;
  worldH = WORLD_H;
  velocity = 0;
  scroll = 0;
  speed = 168;
  gates: Gate[] = [];
  particles: Particle[] = [];
  score: ScoreState = createScore();
  started = false;
  paused = false;
  over = false;
  wonRun = false;
  shake = 0;
  mistakes = 0;
  time = 0;
  events: SessionEvent[] = [];
  private readonly practiceSafe: boolean;
  private spawnX = WORLD_W + 80;

  setWorldSize(worldW: number, worldH: number): void {
    const prevH = this.worldH || worldH;
    this.worldW = worldW;
    this.worldH = worldH;
    this.birdY = (this.birdY / prevH) * worldH;
  }

  constructor(config: SessionConfig) {
    this.mode = config.mode;
    this.world = config.world;
    this.words = config.words;
    this.practiceSafe = config.practiceSafe;
    this.rng = mulberry32(hashString(config.seed));
    this.worldW = config.worldW ?? WORLD_W;
    this.worldH = config.worldH ?? WORLD_H;
    this.birdY = this.worldH / 2;
    this.resetWord();
  }

  get word(): LexiconWord {
    return this.words[this.wordIndex] ?? this.words[0]!;
  }

  get neededLetter(): string | null {
    const letters = collectibleLetters(this.word);
    return letters[this.letterIndex] ?? null;
  }

  flap(): void {
    if (this.over || this.paused) return;
    if (!this.started) this.started = true;
    this.velocity = -390;
    this.events.push({ type: "flap" });
  }

  pause(): void {
    if (!this.over) this.paused = true;
  }

  resume(): void {
    this.paused = false;
  }

  drainEvents(): SessionEvent[] {
    const out = this.events;
    this.events = [];
    return out;
  }

  update(dt: number): void {
    if (!this.started || this.paused || this.over) {
      this.time += dt;
      return;
    }
    this.time += dt;
    this.velocity += 1180 * dt;
    this.velocity = Math.min(this.velocity, 620);
    this.birdY += this.velocity * dt;
    this.scroll += this.speed * dt;
    this.shake = Math.max(0, this.shake - dt * 8);

    if (this.mode === "endless") {
      this.speed = Math.min(280, 168 + this.score.words * 6);
    }

    for (const gate of this.gates) {
      gate.x -= this.speed * dt;
      for (const orb of gate.orbs) orb.x -= this.speed * dt;
    }

    this.spawnIfNeeded();
    this.collide();
    this.updateParticles(dt);

    if (this.birdY < 8 || this.birdY + BIRD_H > this.worldH - 36) {
      this.crash();
    }
  }

  private resetWord(): void {
    this.letterIndex = 0;
    this.collected = [];
    this.gates = [];
    this.spawnX = this.worldW + 120;
    const letters = collectibleLetters(this.word);
    for (const letter of letters) {
      this.spawnGate(letter);
    }
  }

  private spawnIfNeeded(): void {
    const last = this.gates[this.gates.length - 1];
    if (this.mode === "endless" && (!last || last.x < this.worldW - 40) && this.letterIndex >= collectibleLetters(this.word).length) {
      // word completion handled in collide
    }
    this.gates = this.gates.filter((gate) => gate.x + gate.width > -40);
  }

  private spawnGate(letter: string): void {
    const gapH = this.mode === "practice" ? 230 : this.mode === "endless" ? 188 : 208;
    const gapY = 70 + this.rng() * Math.max(40, this.worldH - gapH - 130);
    const distractors = similarAksharas(letter, 2, this.rng);
    const choices = shuffle(
      [
        { letter, correct: true },
        ...distractors.map((item) => ({ letter: item, correct: false })),
      ],
      this.rng,
    );
    const orbs: Orb[] = choices.map((choice, i) => ({
      letter: choice.letter,
      correct: choice.correct,
      taken: false,
      r: 22,
      x: this.spawnX + 28,
      y: gapY + 36 + i * ((gapH - 72) / Math.max(1, choices.length - 1)),
    }));
    this.gates.push({
      x: this.spawnX,
      width: 70,
      gapY,
      gapH,
      orbs,
      passed: false,
      needed: letter,
    });
    this.spawnX += 250 + this.rng() * 40;
  }

  private collide(): void {
    const bird = birdHitbox(this.birdX, this.birdY, BIRD_W, BIRD_H);
    for (const gate of this.gates) {
      const top: Rect = { x: gate.x, y: 0, w: gate.width, h: gate.gapY };
      const bot: Rect = {
        x: gate.x,
        y: gate.gapY + gate.gapH,
        w: gate.width,
        h: this.worldH - (gate.gapY + gate.gapH),
      };
      if (circleRectOverlap(bird, top) || circleRectOverlap(bird, bot)) {
        this.crash();
        return;
      }

      for (const orb of gate.orbs) {
        if (orb.taken) continue;
        if (circleOverlap(bird, { x: orb.x, y: orb.y, r: orb.r })) {
          orb.taken = true;
          if (orb.correct && orb.letter === this.neededLetter) {
            this.collected.push(orb.letter);
            this.letterIndex += 1;
            this.score = collectLetter(this.score);
            this.burst(orb.x, orb.y, this.world.palette.accent);
            this.events.push({ type: "collect", letter: orb.letter });
            if (this.letterIndex >= collectibleLetters(this.word).length) {
              this.finishWord();
              return;
            }
          } else if (!this.practiceSafe) {
            this.mistakes += 1;
            this.events.push({ type: "wrong", letter: orb.letter });
            this.crash();
            return;
          } else {
            this.mistakes += 1;
            this.score = breakCombo(this.score);
            this.events.push({ type: "wrong", letter: orb.letter });
            this.shake = 0.4;
          }
        }
      }

      if (!gate.passed && gate.x + gate.width < this.birdX) {
        gate.passed = true;
        const stillNeeded = gate.orbs.some((orb) => orb.correct && !orb.taken);
        if (stillNeeded && !this.practiceSafe) {
          this.crash();
          return;
        }
        if (stillNeeded && this.practiceSafe && gate.needed === this.neededLetter) {
          this.spawnGate(gate.needed);
        }
      }
    }
  }

  private finishWord(): void {
    const finished = this.word;
    this.score = completeWord(this.score);
    this.events.push({ type: "word", word: finished });
    if (this.wordIndex + 1 < this.words.length) {
      this.wordIndex += 1;
      this.resetWord();
      this.birdY = Math.min(Math.max(this.birdY, 80), this.worldH - 120);
      this.velocity = -80;
    } else if (this.mode === "endless") {
      this.wordIndex = pickIndex(this.rng, this.words.length);
      this.resetWord();
    } else {
      this.over = true;
      this.wonRun = true;
      this.events.push({ type: "complete-run" });
    }
  }

  private crash(): void {
    if (this.over) return;
    this.over = true;
    this.shake = 1;
    this.events.push({ type: "crash" });
  }

  private burst(x: number, y: number, color: string): void {
    for (let i = 0; i < 14; i += 1) {
      const a = this.rng() * Math.PI * 2;
      const s = 40 + this.rng() * 90;
      this.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s,
        life: 0.45,
        max: 0.45,
        color,
        size: 2 + this.rng() * 3,
      });
    }
  }

  private updateParticles(dt: number): void {
    for (const p of this.particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 80 * dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);
  }
}

export function buildRunWords(
  mode: GameMode,
  lexicon: Lexicon,
  selected: LexiconWord[],
  seed: string,
): LexiconWord[] {
  if (mode === "endless") return shuffle(lexicon.words, mulberry32(hashString(seed)));
  if (mode === "daily") return selected;
  if (mode === "practice") return selected.length ? selected : lexicon.words.slice(0, 8);
  return selected;
}
