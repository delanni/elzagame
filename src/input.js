const JUMP_CODES = new Set(['Space', 'ArrowUp', 'KeyW']);
const DASH_CODES = new Set([
  'ShiftLeft',
  'ShiftRight',
  'KeyD',
  'ArrowRight',
  'KeyX',
]);

export class InputController {
  constructor(target, handlers) {
    this.target = target;
    this.handlers = handlers;
    this.activePointerId = null;

    this.onKeyDown = (event) => {
      if (JUMP_CODES.has(event.code)) {
        event.preventDefault();
        if (event.repeat) {
          return;
        }
        this.handlers.onActionDown?.();
        return;
      }

      if (DASH_CODES.has(event.code)) {
        event.preventDefault();
        if (event.repeat) {
          return;
        }
        this.handlers.onDashDown?.();
        return;
      }

      if (event.code === 'KeyR') {
        this.handlers.onRestartKey?.();
        return;
      }

      if (event.code === 'KeyM') {
        this.handlers.onMuteKey?.();
      }
    };

    this.onKeyUp = (event) => {
      if (JUMP_CODES.has(event.code)) {
        this.handlers.onActionUp?.();
      }
    };

    this.onPointerDown = (event) => {
      if (event.target instanceof Element && event.target.closest('button')) {
        return;
      }
      if (event.button !== undefined && event.button !== 0) {
        return;
      }
      event.preventDefault();
      this.activePointerId = event.pointerId;
      this.handlers.onActionDown?.();
    };

    this.onPointerUp = (event) => {
      if (
        this.activePointerId === null ||
        event.pointerId === this.activePointerId
      ) {
        this.activePointerId = null;
        this.handlers.onActionUp?.();
      }
    };

    window.addEventListener('keydown', this.onKeyDown, { passive: false });
    window.addEventListener('keyup', this.onKeyUp);
    this.target.addEventListener('pointerdown', this.onPointerDown);
    window.addEventListener('pointerup', this.onPointerUp);
    window.addEventListener('pointercancel', this.onPointerUp);
  }

  destroy() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    this.target.removeEventListener('pointerdown', this.onPointerDown);
    window.removeEventListener('pointerup', this.onPointerUp);
    window.removeEventListener('pointercancel', this.onPointerUp);
  }
}
