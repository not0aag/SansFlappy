export interface LoopHandlers {
  update: (dt: number) => void;
  render: (alpha: number) => void;
}

export class FixedLoop {
  private raf = 0;
  private last = 0;
  private acc = 0;
  private running = false;
  private readonly step: number;

  constructor(
    private readonly handlers: LoopHandlers,
    hz = 60,
  ) {
    this.step = 1 / hz;
  }

  start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    this.acc = 0;
    const frame = (now: number) => {
      if (!this.running) return;
      const elapsed = Math.min(0.05, (now - this.last) / 1000);
      this.last = now;
      this.acc += elapsed;
      while (this.acc >= this.step) {
        this.handlers.update(this.step);
        this.acc -= this.step;
      }
      this.handlers.render(this.acc / this.step);
      this.raf = requestAnimationFrame(frame);
    };
    this.raf = requestAnimationFrame(frame);
  }

  stop(): void {
    this.running = false;
    cancelAnimationFrame(this.raf);
  }

  get isRunning(): boolean {
    return this.running;
  }
}
