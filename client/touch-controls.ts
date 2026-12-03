type TouchElements = {
  canvas: HTMLElement;
  stick: HTMLElement;
  knob: HTMLElement;
  jump: HTMLElement;
  build: HTMLElement;
};

type TouchActions = {
  enabled: () => boolean;
  mouseDragsCanvas?: () => boolean;
  takeControl?: () => void;
  canvasTap?: () => void;
  look: (dx: number, dy: number) => void;
  build: () => void;
};

type StickGeometry = { x: number; y: number; radius: number; knobTravel: number };
type Gesture = { element: HTMLElement; x: number; y: number; tapTravel?: number; pad?: StickGeometry };

/** Each active finger owns its original control, even after it leaves the control's bounds. */
export class TouchControls {
  forward = 0;
  strafe = 0;
  private pointers = new Map<number, Gesture>();
  private listeners = new AbortController();
  private jumpHeld = false;
  private jumpQueued = false;
  private jumpUntil = 0;
  private buildClickReady = false;

  constructor(private elements: TouchElements, private actions: TouchActions) {
    const { canvas, stick, jump, build } = elements;
    const doc = canvas.ownerDocument;
    const win = doc.defaultView!;
    const options = { signal: this.listeners.signal };
    for (const element of [canvas, stick, jump, build]) {
      element.addEventListener('pointerdown', this.start, options);
      element.addEventListener('lostpointercapture', this.finish, options);
    }
    doc.addEventListener('pointermove', this.move, options);
    for (const type of ['pointerup', 'pointercancel'] as const) {
      doc.addEventListener(type, this.finish, options);
    }
    build.addEventListener('click', event => {
      // Keyboard and assistive activation have no preceding pointer gesture.
      const keyboard = this.keyboardClick(event);
      const activated = this.buildClickReady || keyboard;
      this.buildClickReady = false;
      if (activated && this.actions.enabled()) {
        if (!keyboard) canvas.focus({ preventScroll: true });
        this.actions.build();
      }
    }, options);
    jump.addEventListener('click', event => {
      if (!this.actions.enabled()) return;
      if (this.keyboardClick(event)) this.jumpQueued = true;
      else canvas.focus({ preventScroll: true });
    }, options);
    win.addEventListener('blur', this.reset, options);
    win.addEventListener('resize', this.reset, options);
    win.addEventListener('pagehide', this.reset, options);
    doc.addEventListener('visibilitychange', () => { if (doc.hidden) this.reset(); }, options);
  }

  private keyboardClick(event: MouseEvent) {
    return event.detail === 0 && !('pointerType' in event && event.pointerType);
  }

  /** Sample with each active frame. A short tap must reach prediction and the 30 Hz server input. */
  get jump() {
    const now = performance.now();
    if (this.jumpQueued) {
      this.jumpQueued = false;
      this.jumpUntil = now + 100;
    }
    return this.jumpHeld || now < this.jumpUntil;
  }

  private start = (event: PointerEvent) => {
    const element = event.currentTarget as HTMLElement;
    const { canvas, stick, knob, jump, build } = this.elements;
    if (!this.actions.enabled() || this.pointers.has(event.pointerId)) return;
    if (element === canvas && event.pointerType === 'mouse' && this.actions.mouseDragsCanvas?.() === false) return;
    if (event.button !== 0 && !(event.button === 2 && element === canvas && event.pointerType === 'mouse')) return;
    for (const existing of this.pointers.values()) if (existing.element === element) return;

    this.actions.takeControl?.();
    const gesture: Gesture = { element, x: event.clientX, y: event.clientY };
    if(element===canvas&&event.button===0)gesture.tapTravel=0;
    this.pointers.set(event.pointerId, gesture);
    try { element.setPointerCapture(event.pointerId); } catch { /* Document events still track this pointer. */ }
    if (element !== canvas) element.classList.add('pressed');
    if (element === stick) {
      const box = stick.getBoundingClientRect();
      const diameter = Math.min(box.width, box.height);
      gesture.pad = {
        x: box.left + box.width / 2,
        y: box.top + box.height / 2,
        radius: Math.max(1, diameter * .43),
        knobTravel: Math.max(0, (diameter - knob.getBoundingClientRect().width) / 2),
      };
      this.updateStick(gesture.pad, event.clientX, event.clientY);
    }
    if (element === jump) { this.jumpHeld = true; this.jumpQueued = true; }
    if (element === build) this.buildClickReady = false;
    // Buttons retain their native click and keyboard activation semantics.
    if (element === stick || element === canvas) event.preventDefault();
  };

  private move = (event: PointerEvent) => {
    const gesture = this.pointers.get(event.pointerId);
    if (!gesture) return;
    if (!this.actions.enabled()) { this.reset(); return; }
    if (gesture.pad) this.updateStick(gesture.pad, event.clientX, event.clientY);
    if (gesture.element === this.elements.canvas) {
      const dx=event.clientX-gesture.x,dy=event.clientY-gesture.y;
      if(gesture.tapTravel!==undefined)gesture.tapTravel+=Math.hypot(dx,dy);
      this.actions.look(dx,dy);
      gesture.x = event.clientX;
      gesture.y = event.clientY;
    }
  };

  private updateStick(pad: StickGeometry, x: number, y: number) {
    const dx = x - pad.x, dy = y - pad.y;
    const distance = Math.hypot(dx, dy);
    const travel = Math.min(1, distance / pad.radius);
    // A small radial dead zone removes resting-thumb noise without speeding up diagonals.
    const speed = Math.max(0, (travel - .09) / .91);
    this.forward = distance ? -dy / distance * speed : 0;
    this.strafe = distance ? dx / distance * speed : 0;
    const offset = distance ? travel * pad.knobTravel / distance : 0;
    this.elements.stick.style.setProperty('--stick-x', dx * offset + 'px');
    this.elements.stick.style.setProperty('--stick-y', dy * offset + 'px');
  }

  private finish = (event: PointerEvent) => {
    const gesture = this.pointers.get(event.pointerId);
    if (!gesture || (event.type === 'lostpointercapture' && event.target !== gesture.element)) return;
    const { element } = gesture;
    if(element===this.elements.canvas&&event.type==='pointerup'&&gesture.tapTravel!==undefined&&
      gesture.tapTravel+Math.hypot(event.clientX-gesture.x,event.clientY-gesture.y)<6&&this.actions.enabled())
      this.actions.canvasTap?.();
    if (element === this.elements.build && event.type === 'pointerup') {
      const box = element.getBoundingClientRect();
      this.buildClickReady = event.clientX >= box.left && event.clientX <= box.right &&
        event.clientY >= box.top && event.clientY <= box.bottom && this.actions.enabled();
    }
    if (element === this.elements.jump) {
      this.jumpHeld = false;
      if (event.type !== 'pointerup') { this.jumpQueued = false; this.jumpUntil = 0; }
    }
    this.release(event.pointerId, gesture);
  };

  private release(id: number, gesture: Gesture) {
    this.pointers.delete(id);
    if (gesture.element !== this.elements.canvas) gesture.element.classList.remove('pressed');
    if (gesture.pad) {
      this.forward = this.strafe = 0;
      this.elements.stick.style.removeProperty('--stick-x');
      this.elements.stick.style.removeProperty('--stick-y');
    }
    if (gesture.element.hasPointerCapture(id)) gesture.element.releasePointerCapture(id);
  }

  reset = () => {
    for (const [id, gesture] of this.pointers) this.release(id, gesture);
    this.jumpHeld = this.jumpQueued = this.buildClickReady = false;
    this.jumpUntil = 0;
  };

  dispose() { this.reset(); this.listeners.abort(); }
}
