// Aurora Curling - keyboard and mouse controls.
// Aiming: press on the ice near the hack and drag back like a slingshot -
// the pull distance sets the weight, the pull line sets the delivery line.
// Rotation: ArrowLeft / ArrowRight (or A / D, or the on-screen buttons).
// Sweeping: hold the mouse button (or Space) while your stone slides.

export class InputController {
  constructor(canvas, handlers) {
    this.canvas = canvas;
    this.h = handlers; // { onLaunch, onRotation, onSweep, onClick, onHover }
    this.dragging = false;
    this.dragFrom = null; // canvas px of the stone
    this.dragNow = null;
    this.sweepHeld = false;

    canvas.addEventListener('pointerdown', (e) => this.down(e));
    canvas.addEventListener('pointermove', (e) => this.move(e));
    window.addEventListener('pointerup', (e) => this.up(e));
    window.addEventListener('keydown', (e) => this.key(e));
    window.addEventListener('keyup', (e) => {
      if (e.code === 'Space' && this.sweepHeld) { this.sweepHeld = false; this.h.onSweep(false); }
    });
  }

  pos(e) {
    const r = this.canvas.getBoundingClientRect();
    return {
      x: (e.clientX - r.left) * (this.canvas.width / r.width),
      y: (e.clientY - r.top) * (this.canvas.height / r.height),
    };
  }

  down(e) {
    const p = this.pos(e);
    if (this.h.onClick && this.h.onClick(p.x, p.y)) return;
    if (this.h.canAim && this.h.canAim()) {
      this.dragging = true;
      this.dragFrom = p; // slingshot: the pull is relative to where you press
      this.dragNow = p;
      this.move(e);
    } else if (this.h.canSweep && this.h.canSweep()) {
      this.sweepHeld = true;
      this.h.onSweep(true);
    }
  }

  move(e) {
    const p = this.pos(e);
    if (this.h.onHover) this.h.onHover(p);
    if (this.dragging) {
      this.dragNow = p;
      if (this.h.onAim) {
        const dx = this.dragFrom.x - p.x, dy = this.dragFrom.y - p.y;
        const pull = Math.hypot(dx, dy);
        if (pull > 8) {
          this.h.onAim({
            dirX: dx / pull, dirY: dy / pull,
            power: Math.min(1, pull / 230),
          });
        }
      }
    }
  }

  up() {
    if (this.dragging) {
      this.dragging = false;
      const dx = this.dragFrom.x - this.dragNow.x;
      const dy = this.dragFrom.y - this.dragNow.y;
      const pull = Math.hypot(dx, dy);
      if (pull > 24 && this.h.onLaunch) {
        this.h.onLaunch({ pullPx: pull, dirX: dx / pull, dirY: dy / pull });
      } else if (this.h.onAim) {
        this.h.onAim(null);
      }
      this.dragFrom = null; this.dragNow = null;
    }
    if (this.sweepHeld) { this.sweepHeld = false; this.h.onSweep(false); }
  }

  key(e) {
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') this.h.onRotation(-1);
    if (e.code === 'ArrowRight' || e.code === 'KeyD') this.h.onRotation(1);
    if (this.h.onPowerPreset) {
      if (e.code === 'Digit1' || e.code === 'Numpad1') this.h.onPowerPreset(0);
      if (e.code === 'Digit2' || e.code === 'Numpad2') this.h.onPowerPreset(1);
      if (e.code === 'Digit3' || e.code === 'Numpad3') this.h.onPowerPreset(2);
      if (e.code === 'Digit0' || e.code === 'Numpad0') this.h.onPowerPreset(-1);
    }
    if (e.code === 'Space' && this.h.canSweep && this.h.canSweep() && !this.sweepHeld) {
      this.sweepHeld = true;
      this.h.onSweep(true);
    }
  }
}
