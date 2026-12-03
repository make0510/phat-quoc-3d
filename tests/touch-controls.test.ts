import assert from 'node:assert/strict';
import test from 'node:test';
import { TouchControls } from '../client/touch-controls.js';

class TestDocument extends EventTarget {
  defaultView = new EventTarget();
  hidden = false;
}

class TestElement extends EventTarget {
  captures = new Set<number>();
  classes = new Set<string>();
  classList = { add: (name: string) => this.classes.add(name), remove: (name: string) => this.classes.delete(name) };
  styles = new Map<string, string>();
  style = {
    setProperty: (name: string, value: string) => this.styles.set(name, value),
    removeProperty: (name: string) => this.styles.delete(name),
  };
  constructor(readonly ownerDocument: TestDocument, private width = 100) { super(); }
  focus() {}
  getBoundingClientRect() { return { left: 0, top: 0, width: this.width, height: this.width, right: this.width, bottom: this.width }; }
  setPointerCapture(id: number) { this.captures.add(id); }
  hasPointerCapture(id: number) { return this.captures.has(id); }
  releasePointerCapture(id: number) { this.captures.delete(id); }
}

function pointer(target: EventTarget, type: string, id: number, x: number, y: number, pointerType = 'touch', button = 0) {
  const event = Object.assign(new Event(type, {cancelable: true}), {pointerId: id, pointerType, clientX: x, clientY: y, button});
  target.dispatchEvent(event);
}

function click(target: EventTarget, detail: number) {
  target.dispatchEvent(Object.assign(new Event('click'), { detail }));
}

function setup() {
  const doc = new TestDocument();
  const canvas = new TestElement(doc), stick = new TestElement(doc), knob = new TestElement(doc, 40);
  const jump = new TestElement(doc), build = new TestElement(doc);
  const state = { enabled: true, builds: 0, taps: 0, looks: [] as number[][] };
  const controls = new TouchControls({ canvas, stick, knob, jump, build } as unknown as ConstructorParameters<typeof TouchControls>[0], {
    enabled: () => state.enabled, canvasTap:()=>state.taps++, build: () => state.builds++, look: (x, y) => state.looks.push([x, y]),
  });
  return { doc, canvas, stick, jump, build, controls, state };
}

test('joystick dead zone, fractional speed and diagonal clamp use one radial response', () => {
  const { doc, stick, controls } = setup();
  pointer(stick, 'pointerdown', 7, 52, 51);
  assert.equal(Math.hypot(controls.forward, controls.strafe), 0);
  pointer(doc, 'pointermove', 7, 50, 28);
  assert.ok(controls.forward > .43 && controls.forward < .49);
  assert.equal(controls.strafe, 0);
  pointer(doc, 'pointermove', 7, 250, -150);
  assert.ok(Math.abs(Math.hypot(controls.forward, controls.strafe) - 1) < 1e-8);
  assert.equal(controls.strafe, controls.forward);
  assert.ok(Number.parseFloat(stick.styles.get('--stick-x')!) < 30);
  pointer(doc, 'pointerup', 7, 250, -150);
  assert.equal(controls.strafe, 0);
  assert.equal(controls.forward, 0);
  assert.equal(stick.styles.size, 0);
  controls.dispose();
});

test('separate fingers move, aim and jump together, and a second finger cannot steal aim', () => {
  const { doc, canvas, stick, jump, controls, state } = setup();
  pointer(stick, 'pointerdown', 1, 50, 5);
  pointer(canvas, 'pointerdown', 2, 200, 200);
  pointer(canvas, 'pointerdown', 3, 500, 100);
  pointer(jump, 'pointerdown', 4, 30, 30);
  pointer(doc, 'pointermove', 3, 0, 0);
  pointer(doc, 'pointermove', 2, 214, 197);
  pointer(doc, 'pointermove', 2, 224, 206);
  assert.deepEqual(state.looks, [[14, -3], [10, 9]]);
  assert.equal(controls.forward, 1);
  assert.equal(controls.jump, true);
  pointer(canvas, 'lostpointercapture', 2, 0, 0);
  pointer(doc, 'pointermove', 2, 500, 500);
  assert.equal(state.looks.length, 2);
  assert.equal(controls.forward, 1);
  pointer(doc, 'pointercancel', 4, 50, 50);
  assert.equal(controls.jump, false);
  assert.equal(state.builds, 0);
  controls.dispose();
});

test('a very short jump waits for its first frame, lasts multiple network ticks, then releases', t => {
  const { doc, jump, controls } = setup();
  let now = 100;
  t.mock.method(performance, 'now', () => now);
  pointer(jump, 'pointerdown', 1, 20, 20);
  pointer(doc, 'pointerup', 1, 20, 20);
  now += 300;
  assert.equal(controls.jump, true);
  now += 66;
  assert.equal(controls.jump, true);
  now += 60;
  assert.equal(controls.jump, false);
  click(jump, 0);
  assert.equal(controls.jump, true);
  controls.dispose();
});

test('only a completed build button activation builds, including keyboard and mouse alternatives', () => {
  const { doc, canvas, build, controls, state } = setup();
  for (const device of ['touch', 'mouse', 'pen']) {
    pointer(canvas, 'pointerdown', 1, 200, 100, device);
    pointer(doc, 'pointermove', 1, 235, 101, device);
    pointer(doc, 'pointerup', 1, 235, 101, device);
    pointer(build, 'pointerdown', 1, 60, 40, device);
    pointer(doc, 'pointerup', 1, 60, 40, device);
    click(build, 1);
    click(build, 1);
  }
  assert.equal(state.looks.length, 3);
  assert.equal(state.builds, 3);
  pointer(build, 'pointerdown', 1, 50, 50);
  pointer(doc, 'pointerup', 1, 250, 250);
  click(build, 1);
  assert.equal(state.builds, 3);
  click(build, 0);
  assert.equal(state.builds, 4);
  controls.dispose();
});

test('pause, resize, blur and hidden tabs clear captured pointers and all pending input', () => {
  const { doc, stick, jump, build, canvas, controls, state } = setup();
  for (const cancel of [
    () => controls.reset(),
    () => doc.defaultView.dispatchEvent(new Event('resize')),
    () => doc.defaultView.dispatchEvent(new Event('blur')),
    () => { doc.hidden = true; doc.dispatchEvent(new Event('visibilitychange')); doc.hidden = false; },
  ]) {
    pointer(stick, 'pointerdown', 1, 50, 0);
    pointer(jump, 'pointerdown', 2, 10, 10);
    pointer(canvas, 'pointerdown', 3, 100, 100);
    pointer(build, 'pointerdown', 4, 10, 10);
    cancel();
    for (const element of [stick, jump, build, canvas]) assert.equal(element.captures.size, 0);
    assert.equal(controls.forward, 0);
    assert.equal(controls.jump, false);
    pointer(doc, 'pointermove', 3, 300, 300);
    pointer(doc, 'pointerup', 4, 10, 10);
    click(build, 1);
  }
  state.enabled = false;
  click(build, 0);
  pointer(stick, 'pointerdown', 5, 3, 0);
  assert.equal(controls.forward, 0);
  assert.equal(state.builds, 0);
  assert.deepEqual(state.looks, []);
  controls.dispose();
});

test('a resting primary mouse click or fingertip sweeps while a drag or right click only looks',()=>{
  const {doc,canvas,controls,state}=setup();
  for(const device of ['mouse','touch']){
    pointer(canvas,'pointerdown',1,30,30,device);pointer(doc,'pointerup',1,31,31,device);
    pointer(canvas,'pointerdown',1,30,30,device);pointer(doc,'pointermove',1,45,30,device);pointer(doc,'pointerup',1,30,30,device);
    pointer(canvas,'pointerdown',1,30,30,device);pointer(doc,'pointercancel',1,30,30,device);
  }
  pointer(canvas,'pointerdown',1,30,30,'mouse',2);pointer(doc,'pointerup',1,30,30,'mouse',2);
  assert.equal(state.taps,2);controls.dispose();
});
