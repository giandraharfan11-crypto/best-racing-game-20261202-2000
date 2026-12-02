// Senja Ridge Rally — input.js
// One clear job: keyboard and mouse state. The game reads this, never the
// DOM events directly, so controls stay testable and the same in every state.

export class InputState {
  constructor() {
    this.up = false;
    this.down = false;
    this.left = false;
    this.right = false;
    this.handbrake = false;
    this.mouseX = 0;
    this.mouseY = 0;
    this.clicked = false;
    this.pressedKeys = new Set();
    this.pressedHandler = (event) => this.onKeyDown(event);
    this.releasedHandler = (event) => this.onKeyUp(event);
    this.mouseMoveHandler = (event) => this.onMouseMove(event);
    this.mouseDownHandler = (event) => this.onMouseDown(event);
  }

  attach(canvas) {
    this.canvas = canvas;
    window.addEventListener('keydown', this.pressedHandler);
    window.addEventListener('keyup', this.releasedHandler);
    // Losing the window must never leave a key stuck down.
    window.addEventListener('blur', () => this.clear());
    canvas.addEventListener('mousemove', this.mouseMoveHandler);
    canvas.addEventListener('mousedown', this.mouseDownHandler);
  }

  detach() {
    window.removeEventListener('keydown', this.pressedHandler);
    window.removeEventListener('keyup', this.releasedHandler);
    if (this.canvas) {
      this.canvas.removeEventListener('mousemove', this.mouseMoveHandler);
      this.canvas.removeEventListener('mousedown', this.mouseDownHandler);
    }
  }

  onKeyDown(event) {
    const key = event.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) {
      event.preventDefault();
    }
    if (event.repeat) return;
    this.pressedKeys.add(key);
    this.refreshHeldKeys();
  }

  onKeyUp(event) {
    this.pressedKeys.delete(event.key.toLowerCase());
    this.refreshHeldKeys();
  }

  refreshHeldKeys() {
    const keys = this.pressedKeys;
    this.up = keys.has('w') || keys.has('arrowup');
    this.down = keys.has('s') || keys.has('arrowdown');
    this.left = keys.has('a') || keys.has('arrowleft');
    this.right = keys.has('d') || keys.has('arrowright');
    this.handbrake = keys.has(' ');
  }

  // One-shot key presses the game consumes: Enter, R, P, M, Escape.
  consumeKey(key) {
    const wanted = key.toLowerCase();
    if (this.pressedKeys.has(wanted)) {
      this.pressedKeys.delete(wanted);
      this.refreshHeldKeys();
      return true;
    }
    return false;
  }

  onMouseMove(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = event.clientX - rect.left;
    this.mouseY = event.clientY - rect.top;
  }

  onMouseDown(event) {
    const rect = this.canvas.getBoundingClientRect();
    this.mouseX = event.clientX - rect.left;
    this.mouseY = event.clientY - rect.top;
    this.clicked = true;
  }

  // One-shot click the game consumes each frame.
  consumeClick() {
    const was = this.clicked;
    this.clicked = false;
    return was;
  }

  // The driving command for this frame: throttle -1..1, steer -1..1.
  driveCommand() {
    let throttle = 0;
    if (this.up) throttle += 1;
    if (this.down) throttle -= 1;
    let steer = 0;
    if (this.left) steer -= 1;
    if (this.right) steer += 1;
    return { throttle, steer, handbrake: this.handbrake };
  }

  clear() {
    this.pressedKeys.clear();
    this.refreshHeldKeys();
    this.clicked = false;
  }
}
