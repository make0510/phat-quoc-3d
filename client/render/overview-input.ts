import { MathUtils, Spherical, Vector3 } from 'three';
import type { OrbitControls } from 'three/addons/controls/OrbitControls.js';

const orbitKeys = new Set(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','KeyA','KeyD','KeyW','KeyS','Equal','Minus','NumpadAdd','NumpadSubtract','KeyF','KeyR','PageDown','PageUp']);
// The paved courtyard and garage floor are at world height 1.
const minimumHeight=1.22;
export const isOverviewKey = (code: string) => orbitKeys.has(code);

export function overviewAxes(keys: ReadonlySet<string>) {
  const held = (...codes: string[]) => Number(codes.some(code => keys.has(code)));
  return {
    turn: held('ArrowRight','KeyD') - held('ArrowLeft','KeyA'),
    elevation: held('ArrowUp') - held('ArrowDown'),
    zoom: held('Minus','NumpadSubtract','KeyS') - held('Equal','NumpadAdd','KeyW'),
    lift: held('KeyR','PageUp') - held('KeyF','PageDown'),
  };
}

/** Turn about a single focus, keeping its apparent center and respecting OrbitControls limits. */
export class OverviewInput {
  private offset = new Vector3();
  private spherical = new Spherical();
  private closeup?:{eye:Vector3;focus:Vector3;fromEye:Vector3;fromFocus:Vector3;elapsed:number};
  constructor(private orbit: OrbitControls) {}

  cancelCloseup(){this.closeup=undefined;}

  inspect(point:Vector3){
    if(!this.orbit.enabled)return;
    const {object,target}=this.orbit;
    // Flush any residual drag before the flight so the next frame has one camera owner.
    const damping=this.orbit.enableDamping;
    this.orbit.enableDamping=false;this.orbit.update();this.orbit.enableDamping=damping;
    const focus=point.clone();focus.y=Math.max(minimumHeight,focus.y);
    const direction=object.position.clone().sub(focus);direction.y=0;
    if(direction.lengthSq()<.001)direction.set(0,0,1);
    const eye=focus.clone().add(direction.setLength(3.2));eye.y=focus.y+.24;
    this.closeup={eye,focus,fromEye:object.position.clone(),fromFocus:target.clone(),elapsed:0};
  }

  update(dt:number){
    const shot=this.closeup;
    if(shot){
      shot.elapsed+=dt;
      const t=MathUtils.smoothstep(shot.elapsed,0,.55);
      this.orbit.object.position.lerpVectors(shot.fromEye,shot.eye,t);
      this.orbit.target.lerpVectors(shot.fromFocus,shot.focus,t);
      if(t===1)this.cancelCloseup();
    }
    this.orbit.update(dt);
  }

  lift(distance:number){
    if(!this.orbit.enabled||!distance)return;
    this.cancelCloseup();
    const {object,target}=this.orbit;
    // Once the focus reaches the paving the eye can keep descending to wheel height.
    const next=MathUtils.clamp(object.position.y+distance,minimumHeight,180);
    target.y=Math.max(minimumHeight,target.y+next-object.position.y);
    object.position.y=next;
    object.lookAt(target);
  }

  move(turn: number, elevation: number, logZoom: number) {
    if (!this.orbit.enabled || !(turn || elevation || logZoom)) return;
    this.cancelCloseup();
    const { object, target, minPolarAngle, maxPolarAngle, minDistance, maxDistance } = this.orbit;
    const s = this.spherical.setFromVector3(this.offset.copy(object.position).sub(target));
    s.theta += turn;
    s.phi = MathUtils.clamp(s.phi - elevation, minPolarAngle, maxPolarAngle);
    s.radius = MathUtils.clamp(s.radius * Math.exp(logZoom), minDistance, maxDistance);
    object.position.copy(target).add(this.offset.setFromSpherical(s));
    object.lookAt(target);
  }

  keys(pressed: ReadonlySet<string>, dt: number) {
    if (!pressed.size) return;
    const axis = overviewAxes(pressed);
    this.move(axis.turn * dt * 1.35, axis.elevation * dt * .85, axis.zoom * dt * 1.25);
    if(axis.lift)this.lift(axis.lift*dt*MathUtils.clamp(this.orbit.object.position.y*.8,1.6,18));
  }

  bind(canvas: HTMLCanvasElement) {
    // OrbitControls consumes vertical wheel/Chromium pinch. Handle horizontal Mac scrolling
    // and WebKit's native pinch events here so that neither also zooms the page.
    let pinchScale = 0;
    canvas.addEventListener('pointerdown',()=>this.cancelCloseup());
    canvas.addEventListener('wheel', event => {
      if (!this.orbit.enabled) return;
      this.cancelCloseup();
      if(event.altKey&&!event.ctrlKey){
        const unit=event.deltaMode===1?16:event.deltaMode===2?canvas.clientHeight:1;
        event.preventDefault();event.stopImmediatePropagation();
        this.lift(-event.deltaY*unit*.012);return;
      }
      if (pinchScale || (!event.ctrlKey && Math.abs(event.deltaX) > Math.abs(event.deltaY))) {
        event.preventDefault();
        event.stopImmediatePropagation();
        const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? canvas.clientWidth : 1;
        if (!pinchScale) this.move(-event.deltaX * unit * .003, 0, 0);
      }
    }, { capture: true, passive: false });
    for (const name of ['gesturestart','gesturechange','gestureend']) {
      canvas.addEventListener(name, raw => {
        if (name === 'gestureend') {
          if (pinchScale) raw.preventDefault();
          pinchScale = 0;
          return;
        }
        if (!this.orbit.enabled) { pinchScale = 0; return; }
        const scale = (raw as Event & {scale?: number}).scale;
        if (!scale || !Number.isFinite(scale)) return;
        raw.preventDefault();
        if (name === 'gesturechange' && pinchScale) this.move(0, 0, Math.log(pinchScale / scale));
        pinchScale = scale;
      }, { passive: false });
    }
  }
}
