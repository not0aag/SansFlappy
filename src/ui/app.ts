import { AudioEngine } from "../audio/engine";
import { FixedLoop } from "../core/loop";
import { dailySeed } from "../core/rng";
import { describeAkshara, VARNAMALA } from "../data/akshara";
import { SKINS, type SkinId } from "../data/categories";
import { assetUrl, loadLexicon } from "../data/loader";
import { toIast } from "../data/iast";
import type { Lexicon, LexiconWord, WorldDef } from "../data/schema";
import { GameSession, worldSizeForViewport, type GameMode } from "../game/session";
import { masteryStars } from "../game/scoring";
import {
  ACHIEVEMENTS,
  categoryCompletion,
  nextJourneyWord,
  unlockWorlds,
  worldCompletion,
} from "../learning/mastery";
import { dailyChallenge } from "../progress/daily";
import {
  loadSave,
  pushLeaderboard,
  recordWord,
  writeSave,
  type SaveData,
} from "../progress/save";
import { Renderer } from "../render/renderer";

type Screen =
  | "title"
  | "modes"
  | "journey"
  | "world"
  | "practice"
  | "gallery"
  | "varnamala"
  | "settings"
  | "skins"
  | "play"
  | "quiz";

export class App {
  private lexicon: Lexicon | null = null;
  private save: SaveData = loadSave();
  private renderer: Renderer;
  private audio = new AudioEngine();
  private loop: FixedLoop;
  private session: GameSession | null = null;
  private screen: Screen = "title";
  private selectedWorld: WorldDef | null = null;
  private practiceCats = new Set<string>();
  private idleTime = 0;
  private lastWord: LexiconWord | null = null;
  private quizWord: LexiconWord | null = null;
  private pendingMode: GameMode = "journey";
  private overlay: "none" | "hint" | "pause" | "word" | "end" = "none";
  private hudKey = "";

  constructor(
    private readonly root: HTMLElement,
    canvas: HTMLCanvasElement,
  ) {
    this.renderer = new Renderer(canvas);
    this.loop = new FixedLoop({
      update: (dt) => this.update(dt),
      render: () => this.draw(),
    });
    window.addEventListener("resize", () => this.syncWorldSize());
    window.addEventListener("keydown", (event) => this.onKey(event));
    canvas.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      this.onPointer();
    });
  }

  async boot(): Promise<void> {
    this.root.innerHTML = `<div class="screen"><div class="panel"><p>Opening the manuscript…</p></div></div>`;
    try {
      this.lexicon = await loadLexicon();
    } catch (error) {
      this.root.innerHTML = `<div class="screen"><div class="panel"><h1>Could not load the kośa</h1><p>${String(error)}</p></div></div>`;
      return;
    }
    this.applySettings();
    this.show("title");
    await document.fonts.ready;
    this.syncWorldSize();
    this.loop.start();
  }

  private syncWorldSize(): void {
    this.renderer.resize();
    const size = worldSizeForViewport(this.renderer.canvas.clientWidth, this.renderer.canvas.clientHeight);
    this.session?.setWorldSize(size.worldW, size.worldH);
  }

  private applySettings(): void {
    this.audio.setLevels(this.save.settings.music, this.save.settings.sfx);
    this.renderer.setReducedMotion(this.save.settings.reducedMotion);
    document.documentElement.style.setProperty(
      "filter",
      this.save.settings.colorblind ? "saturate(0.85)" : "none",
    );
  }

  private persist(): void {
    writeSave(this.save);
  }

  private show(screen: Screen): void {
    this.screen = screen;
    this.renderUi();
  }

  private update(dt: number): void {
    this.idleTime += dt;
    if (this.session && this.screen === "play") {
      this.session.update(dt);
      for (const event of this.session.drainEvents()) {
        if (event.type === "flap") this.audio.flap();
        if (event.type === "collect") this.audio.collect();
        if (event.type === "wrong") this.audio.wrong();
        if (event.type === "word") {
          this.audio.complete();
          this.onWordComplete(event.word);
        }
        if (event.type === "crash") {
          this.audio.crash();
          this.onRunEnd(false);
        }
        if (event.type === "complete-run") this.onRunEnd(true);
      }
      if (this.session.started && this.overlay === "none") this.renderHud();
    }
  }

  private draw(): void {
    const world = this.session?.world ?? this.selectedWorld ?? this.lexicon?.worlds[0];
    if (!world) return;
    if (this.session && this.screen === "play") {
      this.renderer.draw(this.session, this.save.selectedSkin, this.save.settings.colorblind);
    } else {
      this.renderer.drawIdle(world, this.idleTime, this.save.selectedSkin);
    }
  }

  private onKey(event: KeyboardEvent): void {
    if (event.code === "Space" || event.code === "ArrowUp" || event.code === "KeyW") {
      event.preventDefault();
      this.onPointer();
    }
    if (event.code === "Escape" || event.code === "KeyP") {
        if (this.session && this.screen === "play" && this.overlay !== "word" && this.overlay !== "end") {
        if (this.session.paused) {
          this.session.resume();
          this.overlay = "none";
        } else {
          this.session.pause();
          this.overlay = "pause";
        }
        this.renderUi();
      }
    }
  }

  private onPointer(): void {
    void this.audio.unlock().then(() => this.audio.startAmbient(this.selectedWorld?.id === "sky"));
    if (this.screen === "play" && this.session && !this.session.over) {
      if (this.session.paused) return;
      if (this.overlay === "hint") this.overlay = "none";
      if (this.overlay !== "none") return;
      this.session.flap();
      this.renderHud(true);
    }
  }

  private startRun(mode: GameMode, words: LexiconWord[], world: WorldDef, seed: string): void {
    this.pendingMode = mode;
    this.selectedWorld = world;
    this.session = new GameSession({
      mode,
      words,
      world,
      seed,
      practiceSafe: mode === "practice",
      worldW: this.renderer.worldW,
      worldH: this.renderer.worldH,
    });
    this.save.stats.flights += 1;
    this.persist();
    this.overlay = "hint";
    this.hudKey = "";
    this.show("play");
  }

  private onWordComplete(word: LexiconWord): void {
    this.lastWord = word;
    const stars = masteryStars(1, this.session?.mistakes ?? 0);
    this.save = recordWord(this.save, word.id, stars, this.session?.mistakes ?? 0);
    this.save.stats.letters += word.letters.filter((letter) => letter !== " ").length;
    this.unlockRewards(word);
    this.save.unlockedWorlds = unlockWorlds(this.lexicon!, this.save);
    this.grantAchievements();
    this.persist();
    if (this.save.settings.speech) this.audio.speak(word.name);
    if (this.pendingMode !== "endless") {
      this.session?.pause();
      this.overlay = "word";
      this.showWordCard(word);
    }
  }

  private unlockRewards(word: LexiconWord): void {
    const map: Record<string, SkinId> = {
      गरुडः: "garuda",
      उलूकः: "owl",
      कपोतः: "pigeon",
      काकः: "crow",
    };
    const skin = map[word.name];
    if (skin && !this.save.unlockedSkins.includes(skin)) {
      this.save.unlockedSkins = [...this.save.unlockedSkins, skin];
    }
  }

  private grantAchievements(): void {
    for (const item of ACHIEVEMENTS) {
      if (item.test(this.save) && !this.save.achievements.includes(item.id)) {
        this.save.achievements.push(item.id);
      }
    }
  }

  private onRunEnd(won: boolean): void {
    if (!this.session) return;
    const mode = this.session.mode;
    if (mode === "endless") {
      this.save.stats.bestEndless = Math.max(this.save.stats.bestEndless, this.session.score.score);
    }
    if (mode === "daily") {
      this.save.stats.bestDaily = Math.max(this.save.stats.bestDaily, this.session.score.score);
      this.save.lastDaily = dailySeed();
    }
    this.save = pushLeaderboard(this.save, {
      mode,
      score: this.session.score.score,
      words: this.session.score.words,
      at: Date.now(),
    });
    this.grantAchievements();
    this.persist();
    this.overlay = "end";
    this.showEndCard(won);
  }

  private pictureHtml(word: LexiconWord, large = false): string {
    const size = large ? "width:120px;height:120px" : "";
    if (word.image) {
      return `<img class="picture" style="${size}" src="${assetUrl(word.image)}" alt="${word.name}" />`;
    }
    return `<div class="placeholder manuscript" style="${size}" aria-hidden="true"><span class="sa">${word.categoryLabel.sa.slice(0, 2)}</span><strong class="sa">${word.name.slice(0, 1)}</strong></div>`;
  }

  private renderUi(): void {
    if (!this.lexicon) return;
    if (this.screen === "play") {
      this.renderHud(true);
      if (this.overlay === "hint") this.showStartHint();
      else if (this.overlay === "pause") this.showPause();
      else if (this.overlay === "word" && this.lastWord) this.showWordCard(this.lastWord);
      else if (this.overlay === "end") this.showEndCard(this.session?.wonRun ?? false);
      return;
    }
    const views: Record<Exclude<Screen, "play">, () => string> = {
      title: () => this.titleView(),
      modes: () => this.modesView(),
      journey: () => this.journeyView(),
      world: () => this.worldView(),
      practice: () => this.practiceView(),
      gallery: () => this.galleryView(),
      varnamala: () => this.varnamalaView(),
      settings: () => this.settingsView(),
      skins: () => this.skinsView(),
      quiz: () => this.quizView(),
    };
    this.root.innerHTML = views[this.screen]();
    this.bind();
  }

  private renderHud(force = false): void {
    if (!this.session) return;
    const word = this.session.word;
    const needed = this.session.neededLetter ?? "✓";
    const collected = this.session.collected.join("") || "…";
    const key = `${word.id}|${needed}|${collected}|${this.session.score.score}|${this.overlay}`;
    if (!force && key === this.hudKey && this.root.querySelector(".hud")) return;
    this.hudKey = key;
    this.root.innerHTML = `
      <div class="hud">
        <div class="hud-card">
          <div class="row" style="align-items:center">
            ${this.pictureHtml(word)}
            <div>
              <div class="sa" style="font-size:1.4rem">${word.name}</div>
              <div class="iast">${word.iast}</div>
              <div>Next: <strong class="sa">${needed}</strong></div>
            </div>
          </div>
        </div>
        <div class="hud-card">
          <div>Score ${this.session.score.score}</div>
          <div class="sa">${collected}</div>
          <div>${word.categoryLabel.en}</div>
          <button class="btn ghost" data-action="pause">Pause</button>
        </div>
      </div>
    `;
    this.bind();
  }

  private showStartHint(): void {
    this.root.insertAdjacentHTML(
      "beforeend",
      `<div class="overlay-card"><div class="panel" style="width:min(420px,100%)">
        <p class="kicker">Temple gates</p>
        <h2>Fly the next akṣara</h2>
        <p class="lede">Tap, click, or press Space. Collect the highlighted letter. A wrong orb or a missed gate ends the flight. In Practice, a missed gate returns so you can try again.</p>
        <button class="btn primary" data-action="flap">Begin</button>
      </div></div>`,
    );
    this.bind();
  }

  private showPause(): void {
    this.root.insertAdjacentHTML(
      "beforeend",
      `<div class="overlay-card"><div class="panel" style="width:min(380px,100%)">
        <h2>Paused</h2>
        <div class="row">
          <button class="btn primary" data-action="resume">Resume</button>
          <button class="btn" data-action="modes">Leave flight</button>
        </div>
      </div></div>`,
    );
    this.bind();
  }

  private showWordCard(word: LexiconWord): void {
    const parts = word.letters
      .filter((letter) => letter !== " ")
      .map(
        (letter) =>
          `<div class="ak" title="${describeAkshara(letter)} · ${toIast(letter)}">${letter}</div>`,
      )
      .join("");
    this.root.innerHTML = `
      <div class="overlay-card">
        <div class="panel" style="width:min(520px,100%)">
          <p class="kicker">Word remembered</p>
          <div class="row" style="align-items:center">
            ${this.pictureHtml(word, true)}
            <div>
              <h2 class="sa">${word.name}</h2>
              <p class="iast">${word.iast}</p>
              <p>${word.categoryLabel.en} · ${word.categoryLabel.sa}</p>
            </div>
          </div>
          <div class="varnamala" style="margin:12px 0"><div class="line">${parts}</div></div>
          <div class="row">
            <button class="btn primary" data-action="continue-flight">Continue</button>
            <button class="btn" data-action="quiz-now">Quiz this word</button>
          </div>
        </div>
      </div>`;
    this.bind();
  }

  private showEndCard(won: boolean): void {
    const score = this.session?.score.score ?? 0;
    const words = this.session?.score.words ?? 0;
    this.root.innerHTML = `
      <div class="overlay-card">
        <div class="panel" style="width:min(460px,100%)">
          <p class="kicker">${won ? "Yātrā complete" : "The gate closed"}</p>
          <h2>${won ? "Well flown" : "Try the path again"}</h2>
          <p>Score ${score} · Words ${words}</p>
          <div class="row">
            <button class="btn primary" data-action="retry">Fly again</button>
            <button class="btn" data-action="modes">Modes</button>
            <button class="btn" data-action="gallery">Kośa</button>
          </div>
        </div>
      </div>`;
    this.bind();
  }

  private titleView(): string {
    return `<div class="screen"><div class="panel">
      <p class="kicker sa">शब्दयात्रा</p>
      <h1>SansFlappy: Śabda-Yātrā</h1>
      <p class="lede">A parchment journey through 705 Sanskrit words. See the picture, read the IAST, and fly temple gates to gather each akṣara in order.</p>
      <div class="row">
        <button class="btn primary" data-action="modes">Enter the yātrā</button>
        <button class="btn" data-action="gallery">Open the kośa</button>
        <button class="btn" data-action="varnamala">Varṇamālā</button>
      </div>
      <p class="footer-note">Developed by Alen George | GitHub <a href="https://github.com/not0aag" target="_blank" rel="noreferrer">@not0aag</a></p>
    </div></div>`;
  }

  private modesView(): string {
    return `<div class="screen"><div class="panel">
      <p class="kicker">Choose a path</p>
      <h2>Five ways to travel</h2>
      <div class="grid">
        <button class="mode-card" data-action="journey"><h3>Journey</h3><p>Walk the nine worlds and unlock the next map.</p></button>
        <button class="mode-card" data-action="endless"><h3>Endless</h3><p>Mixed categories, rising speed, local best ${this.save.stats.bestEndless}.</p></button>
        <button class="mode-card" data-action="practice"><h3>Practice</h3><p>Choose categories. A wrong letter does not end the flight.</p></button>
        <button class="mode-card" data-action="daily"><h3>Daily challenge</h3><p>A seeded set of eight words for ${dailySeed()}.</p></button>
        <button class="mode-card" data-action="quiz"><h3>Quiz</h3><p>Match pictures and words between flights.</p></button>
      </div>
      <div class="row" style="margin-top:14px">
        <button class="btn" data-action="title">Back</button>
        <button class="btn" data-action="skins">Birds</button>
        <button class="btn" data-action="settings">Settings</button>
        <button class="btn" data-action="gallery">Kośa</button>
      </div>
    </div></div>`;
  }

  private journeyView(): string {
    const cards = this.lexicon!.worlds
      .map((world) => {
        const unlocked = this.save.unlockedWorlds.includes(world.id);
        const pct = Math.round(worldCompletion(this.lexicon!, this.save, world.id) * 100);
        return `<button class="world-card" data-world="${world.id}" ${unlocked ? "" : "disabled"}>
          <div class="sa world-sa">${world.name.sa}</div>
          <h3>${world.name.en}</h3>
          <p>${world.blurb}</p>
          <div class="meter"><span style="width:${pct}%"></span></div>
          <small>${unlocked ? `${pct}% remembered` : "Locked"}</small>
        </button>`;
      })
      .join("");
    return `<div class="screen"><div class="panel">
      <p class="kicker">Journey map</p>
      <h2>Nine worlds of vocabulary</h2>
      <div class="grid">${cards}</div>
      <div class="row" style="margin-top:14px"><button class="btn" data-action="modes">Back</button></div>
    </div></div>`;
  }

  private worldView(): string {
    const world = this.selectedWorld!;
    const cats = this.lexicon!.categories.filter((category) => world.categories.includes(category.id));
    const list = cats
      .map((category) => {
        const pct = Math.round(categoryCompletion(this.lexicon!, this.save, category.id) * 100);
        return `<button class="world-card" data-category="${category.id}">
          <div class="sa world-sa">${category.label.sa}</div>
          <h3>${category.label.en}</h3>
          <small>${category.words.length} words · ${pct}%</small>
          <div class="meter"><span style="width:${pct}%"></span></div>
        </button>`;
      })
      .join("");
    return `<div class="screen"><div class="panel">
      <p class="kicker sa">${world.name.sa}</p>
      <h2>${world.name.en}</h2>
      <p class="lede">${world.blurb}</p>
      <div class="grid">${list}</div>
      <div class="row" style="margin-top:14px">
        <button class="btn primary" data-action="fly-world">Fly this world</button>
        <button class="btn" data-action="journey">Map</button>
      </div>
    </div></div>`;
  }

  private practiceView(): string {
    const chips = this.lexicon!.categories
      .map((category) => {
        const on = this.practiceCats.has(category.id);
        return `<button class="btn ${on ? "primary" : ""}" data-toggle-cat="${category.id}">${category.label.en}</button>`;
      })
      .join("");
    return `<div class="screen"><div class="panel">
      <p class="kicker">Practice</p>
      <h2>Choose categories</h2>
      <div class="row">${chips}</div>
      <div class="row" style="margin-top:14px">
        <button class="btn primary" data-action="fly-practice">Begin practice</button>
        <button class="btn" data-action="modes">Back</button>
      </div>
    </div></div>`;
  }

  private galleryView(): string {
    const cards = this.lexicon!.words
      .map((word) => {
        const progress = this.save.collected[word.id];
        const stars = "★".repeat(progress?.stars ?? 0) + "☆".repeat(3 - (progress?.stars ?? 0));
        return `<article class="word-card">
          ${this.pictureHtml(word)}
          <div class="sa">${word.name}</div>
          <div class="iast">${word.iast}</div>
          <div class="stars">${stars}</div>
          <small>${word.categoryLabel.en}</small>
        </article>`;
      })
      .join("");
    const known = Object.keys(this.save.collected).length;
    return `<div class="screen"><div class="panel">
      <p class="kicker sa">कोष</p>
      <h2>Word gallery</h2>
      <p class="lede">${known} of ${this.lexicon!.wordCount} words have entered your kośa.</p>
      <div class="gallery">${cards}</div>
      <div class="row" style="margin-top:14px"><button class="btn" data-action="modes">Back</button></div>
    </div></div>`;
  }

  private varnamalaView(): string {
    const vowels = VARNAMALA.vowels.map((item) => `<div class="ak">${item}</div>`).join("");
    const rows = VARNAMALA.consonants
      .map((row) => `<div class="line">${row.map((item) => `<div class="ak">${item}</div>`).join("")}</div>`)
      .join("");
    const matras = VARNAMALA.matras
      .map(([vowel, matra]) => `<div class="ak" title="${vowel}">${matra}</div>`)
      .join("");
    return `<div class="screen"><div class="panel">
      <p class="kicker">Reference</p>
      <h2>Varṇamālā</h2>
      <div class="varnamala">
        <div class="line">${vowels}</div>
        ${rows}
        <p>Mātrās</p>
        <div class="line">${matras}</div>
      </div>
      <div class="row" style="margin-top:14px"><button class="btn" data-action="title">Back</button></div>
    </div></div>`;
  }

  private settingsView(): string {
    const s = this.save.settings;
    return `<div class="screen"><div class="panel settings">
      <h2>Settings</h2>
      <label>Music <input type="range" min="0" max="1" step="0.05" value="${s.music}" data-setting="music" /></label>
      <label>Effects <input type="range" min="0" max="1" step="0.05" value="${s.sfx}" data-setting="sfx" /></label>
      <label>Reduced motion <input type="checkbox" data-setting="reducedMotion" ${s.reducedMotion ? "checked" : ""} /></label>
      <label>Color-blind cues <input type="checkbox" data-setting="colorblind" ${s.colorblind ? "checked" : ""} /></label>
      <label>Speech fallback (Hindi voice, off by default) <input type="checkbox" data-setting="speech" ${s.speech ? "checked" : ""} /></label>
      <div class="row"><button class="btn" data-action="modes">Back</button></div>
    </div></div>`;
  }

  private skinsView(): string {
    const cards = SKINS.map((skin) => {
      const unlocked = this.save.unlockedSkins.includes(skin.id);
      const selected = this.save.selectedSkin === skin.id;
      return `<button class="skin-card" data-skin="${skin.id}" ${unlocked ? "" : "disabled"}>
        <div class="sa">${skin.name}</div>
        <div class="iast">${skin.iast}</div>
        <small>${unlocked ? (selected ? "In flight" : "Unlocked") : `Locked · ${skin.unlock}`}</small>
      </button>`;
    }).join("");
    return `<div class="screen"><div class="panel">
      <h2>Sanskrit birds</h2>
      <div class="grid">${cards}</div>
      <div class="row" style="margin-top:14px"><button class="btn" data-action="modes">Back</button></div>
    </div></div>`;
  }

  private quizView(): string {
    const pictured = this.lexicon!.words.filter(
      (item) => item.image && !item.image.includes("/placeholders/"),
    );
    const pool = pictured.length ? pictured : this.lexicon!.words;
    const word = this.quizWord ?? pool[Math.floor(Math.random() * pool.length)]!;
    this.quizWord = word;
    const options = [word];
    while (options.length < 4) {
      const candidate = this.lexicon!.words[Math.floor(Math.random() * this.lexicon!.words.length)]!;
      if (!options.some((item) => item.id === candidate.id)) options.push(candidate);
    }
    options.sort(() => Math.random() - 0.5);
    const buttons = options
      .map(
        (item) =>
          `<button class="world-card" data-quiz="${item.id}"><div class="sa">${item.name}</div><div class="iast">${item.iast}</div></button>`,
      )
      .join("");
    return `<div class="screen"><div class="panel">
      <p class="kicker">Quiz</p>
      <h2>Which word matches the picture?</h2>
      <div class="row" style="align-items:center;margin-bottom:12px">
        ${this.pictureHtml(word, true)}
        <p class="lede">Look carefully, then choose the Sanskrit word.</p>
      </div>
      <div class="quiz-options">${buttons}</div>
      <p id="quiz-result" class="lede"></p>
      <div class="row"><button class="btn" data-action="quiz">Another</button><button class="btn" data-action="modes">Back</button></div>
    </div></div>`;
  }

  private bind(): void {
    this.root.querySelectorAll<HTMLElement>("[data-action]").forEach((el) => {
      el.addEventListener("click", () => this.handleAction(el.dataset.action ?? ""));
    });
    this.root.querySelectorAll<HTMLElement>("[data-world]").forEach((el) => {
      el.addEventListener("click", () => {
        const world = this.lexicon!.worlds.find((item) => item.id === el.dataset.world);
        if (world) {
          this.selectedWorld = world;
          this.show("world");
        }
      });
    });
    this.root.querySelectorAll<HTMLElement>("[data-category]").forEach((el) => {
      el.addEventListener("click", () => {
        const category = this.lexicon!.categories.find((item) => item.id === el.dataset.category);
        if (!category || !this.selectedWorld) return;
        const next = nextJourneyWord(category.words, this.save) ?? category.words[0]!;
        const rest = category.words.filter((word) => word.id !== next.id);
        this.startRun("journey", [next, ...rest].slice(0, 6), this.selectedWorld, `${category.id}-${Date.now()}`);
      });
    });
    this.root.querySelectorAll<HTMLElement>("[data-toggle-cat]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.dataset.toggleCat!;
        if (this.practiceCats.has(id)) this.practiceCats.delete(id);
        else this.practiceCats.add(id);
        this.renderUi();
      });
    });
    this.root.querySelectorAll<HTMLElement>("[data-skin]").forEach((el) => {
      el.addEventListener("click", () => {
        const id = el.dataset.skin as SkinId;
        if (this.save.unlockedSkins.includes(id)) {
          this.save.selectedSkin = id;
          this.persist();
          this.renderUi();
        }
      });
    });
    this.root.querySelectorAll<HTMLElement>("[data-quiz]").forEach((el) => {
      el.addEventListener("click", () => {
        const result = this.root.querySelector("#quiz-result");
        if (!result || !this.quizWord) return;
        this.root.querySelectorAll("[data-quiz]").forEach((node) => node.classList.remove("correct", "wrong"));
        const chosen = el.dataset.quiz === this.quizWord.id;
        el.classList.add(chosen ? "correct" : "wrong");
        const answer = this.root.querySelector(`[data-quiz="${this.quizWord.id}"]`);
        answer?.classList.add("correct");
        result.textContent = chosen
          ? `Yes — ${this.quizWord.name} (${this.quizWord.iast}).`
          : `Not this one. The word is ${this.quizWord.name}.`;
      });
    });
    this.root.querySelectorAll<HTMLInputElement>("[data-setting]").forEach((el) => {
      el.addEventListener("change", () => {
        const key = el.dataset.setting as keyof SaveData["settings"];
        if (el.type === "checkbox") {
          (this.save.settings[key] as boolean) = el.checked;
        } else {
          (this.save.settings[key] as number) = Number(el.value);
        }
        this.applySettings();
        this.persist();
      });
    });
  }

  private handleAction(action: string): void {
    void this.audio.unlock();
    switch (action) {
      case "title":
        this.session = null;
        this.show("title");
        break;
      case "modes":
        this.session = null;
        this.show("modes");
        break;
      case "journey":
        this.show("journey");
        break;
      case "practice":
        this.show("practice");
        break;
      case "gallery":
        this.show("gallery");
        break;
      case "varnamala":
        this.show("varnamala");
        break;
      case "settings":
        this.show("settings");
        break;
      case "skins":
        this.show("skins");
        break;
      case "quiz":
        this.quizWord = null;
        this.show("quiz");
        break;
      case "quiz-now":
        this.quizWord = this.lastWord;
        this.show("quiz");
        break;
      case "endless": {
        const world = this.lexicon!.worlds[0]!;
        this.startRun("endless", this.lexicon!.words, world, `endless-${Date.now()}`);
        break;
      }
      case "daily": {
        const words = dailyChallenge(this.lexicon!.words, dailySeed(), 8);
        const world = this.lexicon!.worlds.find((item) => item.categories.includes(words[0]!.category))!;
        this.startRun("daily", words, world, dailySeed());
        break;
      }
      case "fly-world": {
        const world = this.selectedWorld!;
        const words = this.lexicon!.words.filter((word) => world.categories.includes(word.category));
        const next = nextJourneyWord(words, this.save) ?? words[0]!;
        const queue = [next, ...words.filter((word) => word.id !== next.id)].slice(0, 8);
        this.startRun("journey", queue, world, `${world.id}-${Date.now()}`);
        break;
      }
      case "fly-practice": {
        const cats = this.practiceCats.size ? Array.from(this.practiceCats) : [this.lexicon!.categories[0]!.id];
        const words = this.lexicon!.words.filter((word) => cats.includes(word.category)).slice(0, 10);
        const world = this.lexicon!.worlds.find((item) => item.categories.includes(cats[0]!))!;
        this.startRun("practice", words, world, `practice-${Date.now()}`);
        break;
      }
      case "flap":
        this.overlay = "none";
        this.session?.flap();
        this.renderHud(true);
        break;
      case "pause":
        this.session?.pause();
        this.overlay = "pause";
        this.renderUi();
        break;
      case "resume":
        this.session?.resume();
        this.overlay = "none";
        this.renderHud(true);
        break;
      case "continue-flight":
        this.session?.resume();
        this.overlay = "none";
        if (this.session?.over) this.onRunEnd(this.session.wonRun);
        else this.renderHud(true);
        break;
      case "retry":
        if (this.session) {
          this.startRun(this.session.mode, this.session.words, this.session.world, `${this.session.mode}-${Date.now()}`);
        }
        break;
      default:
        break;
    }
  }
}
