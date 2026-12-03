import * as THREE from 'three';
import { EYE_HEIGHT, type Body } from '../../shared/physics.js';
import { PALETTE, type Vec3 } from '../../shared/world.js';
import { angleDelta, blend } from '../movement.js';
import type { WorkVisual } from '../construction.js';
import { BuildMotion, createMallet, TOOL_STROKE, type BuildKind, type BuildPose } from './build-motion.js';

import {humanPalm,forearm,cockpitSleeve,clothMaterial,SKIN_COLOR,colorOutfit} from './character-body.js';
import {OUTFITS,type OutfitId} from '../../shared/outfits.js';
import { BroomKit, broomGesture } from './banyan-tools.js';

export type Perspective='third'|'first';
export const readPerspective=(value:string|null):Perspective=>value==='first'?'first':'third';
export type SolidPoint=(x:number,y:number,z:number)=>boolean;
const cameraOffsets=[-.19,0,.19];

// Sweep a small camera volume, including near-plane corners, through both voxel grids.
// Sampling at 10 cm cannot skip a 25 cm workshop wall.
export function clipCamera(eye:THREE.Vector3,desired:THREE.Vector3,solid:SolidPoint) {
  const direction=desired.clone().sub(eye),length=direction.length();
  if(length===0)return eye.clone();
  direction.divideScalar(length);
  const steps=Math.ceil(length/.1);
  for(let i=1;i<=steps;i++){
    const d=length*i/steps,px=eye.x+direction.x*d,py=eye.y+direction.y*d,pz=eye.z+direction.z*d;
    for(const x of cameraOffsets)for(const y of cameraOffsets)for(const z of cameraOffsets){
      if(solid(px+x,py+y,pz+z))return eye.clone().addScaledVector(direction,Math.max(0,d-.12));
    }
  }
  return desired.clone();
}

export class FirstPersonHands {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(65, 1, .03, 5);
  readonly arms = [new THREE.Group(), new THREE.Group()];
  readonly brick: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  readonly mallet = createMallet();
  readonly broomKit=new BroomKit(this.arms[1],this.arms[0]);
  private readonly cloth=clothMaterial(OUTFITS.indigo.tunic);
  private readonly cuff=clothMaterial(OUTFITS.indigo.edging);
  private readonly palms:THREE.Mesh[]=[];
  private readonly forearms: THREE.Group[] = [];
  private mantle = 0;
  private runWeight = 0;
  private readonly motion = new BuildMotion();
  private readonly up = new THREE.Vector3(0, 1, 0);
  private readonly contact = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private readonly surfaceNormal = new THREE.Vector3();
  private stride = 0;
  private walkWeight = 0;
  private materialId = -1;

  constructor() {
    const cloth=this.cloth,cuff=this.cuff,skin=clothMaterial(SKIN_COLOR);
    for (const [i, wrist] of this.arms.entries()) {
      const sleeve=forearm(cloth,skin,cuff);
      sleeve.add(cockpitSleeve(cloth));
      this.forearms.push(sleeve);
      this.scene.add(sleeve,wrist);
      const palm=humanPalm(i===0?-1:1,skin);
      this.palms.push(palm);
      palm.rotation.x=i===0?1.26:.58;
      wrist.add(palm);
    }
    this.brick = new THREE.Mesh(new THREE.BoxGeometry(.24,.109,.163), new THREE.MeshStandardMaterial({roughness:.93}));
    this.brick.position.set(.024,.094,-.072);
    this.brick.visible = false;
    this.arms[0].add(this.brick);
    this.arms[1].add(this.mallet);
    this.setMaterial(3);
    this.scene.add(new THREE.HemisphereLight('#fff4de','#9a8062',2.2));
    const light = new THREE.DirectionalLight('#ffffff',2);
    light.position.set(-2,3,2);
    this.scene.add(light);
  }

  setOutfit(outfit:OutfitId){
    colorOutfit(outfit,this.cloth,this.cuff);
    const length=outfit==='brown'?.54:outfit==='linen'?.81:1;
    for(const arm of this.forearms){
      arm.getObjectByName('forearm-sleeve')!.scale.y=length;
      arm.getObjectByName('sleeve-cuff')!.position.y=.222*(1-length);
    }
  }

  private setMaterial(material:number) {
    if (this.materialId === material) return;
    this.materialId = material;
    this.brick.material.color.set(PALETTE[material] ?? '#b7956a');
  }

  work(material=3, kind: BuildKind='place') {
    this.setMaterial(material);
    this.motion.confirm(kind);
  }

  update(dt:number, distance:number, grounded:boolean, working:boolean, reducedMotion=false,
    recording=false, work?:WorkVisual, aspect=16/9, climbing=false) {
    const pose = work?.pose ?? this.motion.update(dt, working);
    if (work) this.setMaterial(work.material);
    this.mallet.equip(work?.tool ?? 'hammer');
    const walking = grounded && distance>.001 && distance<1;
    this.walkWeight += (Number(walking)-this.walkWeight)*blend(12,dt);
    const speed=walking?distance/Math.max(.001,dt):0;
    this.runWeight+=(THREE.MathUtils.smoothstep(speed,4.65,6.8)-this.runWeight)*blend(9,dt);
    if(walking)this.stride+=Math.PI*distance/(.60+.20*Math.max(0,Math.min(speed,7.1)-.9));
    this.mantle+=(Number(climbing)-this.mantle)*blend(climbing?18:10,dt);
    // Walking sway quietens while seating a brick. It never moves the eye camera.
    const sway = Math.sin(this.stride)*this.walkWeight*(reducedMotion ? .003 : .017)*(1-pose.reach);
    const narrow = THREE.MathUtils.clamp((1.04-aspect)/.48, 0, 1);
    const spacing = THREE.MathUtils.lerp(.31,.12,narrow);
    const restY = THREE.MathUtils.lerp(-.28,-.22,narrow)+(recording ? .064*(1-narrow) : 0);
    const restZ = THREE.MathUtils.lerp(-.72,-.83,narrow) - Math.max(0,9/16-aspect)*.70;
    // Leave space to the right for portrait playback controls, including the head of the mallet.
    const center = (recording ? -.068 : -.055)*narrow;
    const [left,right] = this.arms;

    const reach = pose.reach;
    for(const [i,palm] of this.palms.entries()){
      const flex=palm.morphTargetInfluences!;
      const holding=!!work?.broom||(!work?.emptyHands&&i===1);
      const grasp=holding ? .94 : .16+.52*reach;
      flex[0]+=(grasp-flex[0])*blend(18,dt);
    }
    const leftWorkX = center - .068;
    left.position.set(THREE.MathUtils.lerp(center-spacing,leftWorkX,reach), restY+sway+.043*reach, restZ-.20*reach);
    left.rotation.set(-.055*reach, -.08+.08*reach, -.09+.09*reach, 'YXZ');
    this.brick.visible = pose.kind === 'place' && pose.brick > .001;
    this.brick.scale.setScalar(pose.brick);
    this.mallet.scale.setScalar(THREE.MathUtils.lerp(.90,this.mallet.toolId==='mallet' ? .66 : .72,narrow));
    const broom=work?.broom;
    this.broomKit.show(!!broom,broom?.load);
    this.mallet.visible=!broom&&!work?.emptyHands;
    if(broom){
      const {arc,contact,pour}=broomGesture(broom);
      this.brick.visible=false;
      left.position.set(center-spacing*.80+.045*pour,restY+.06+sway+.19*pour,restZ-.06*contact-.12*pour);
      left.rotation.set(.99+.19*contact-1.18*pour,.16+.12*pour,-.10);
      right.position.set(center+spacing*.80+.04*arc,restY+.085-sway-.035*contact,restZ+.03-.06*contact);
      right.rotation.set(1.06+.13*contact,.04,.16+(.57-.30*narrow)*arc,'YXZ');
    }else if(work?.ritual){
      const t=work.ritual.time;
      const tap=t<.105?THREE.MathUtils.smoothstep(t,0,.105):1-THREE.MathUtils.smoothstep(t,.16,.43);
      right.position.set(center+spacing*(1-.55*tap),restY+.16*tap,restZ-.21*tap);
      right.rotation.set(-.35+.77*tap,-.07,-.18);this.brick.visible=false;
    }else this.poseHammer(pose, center, spacing, restY, restZ, sway, reducedMotion);

    const free=!!work?.emptyHands&&!broom&&!work.ritual;
    const swing=this.walkWeight*(reducedMotion?.25:1)*(1-pose.tool);
    const brace=this.mantle;
    if(brace>.12){this.mallet.visible=false;this.brick.visible=false;}
    for (const [i,wrist] of this.arms.entries()) {
      const side = i===0 ? -1 : 1;
      const beat=-side*Math.sin(this.stride),drive=Math.max(0,beat);
      const palm=this.palms[i];
      if(!broom&&!work?.ritual){
        wrist.position.z-=swing*beat*(free?.085+.06*this.runWeight:.032);
        wrist.position.y+=swing*drive*(.024+.058*this.runWeight);
        wrist.position.x-=side*swing*drive*.029;
        wrist.rotation.x+=swing*beat*.12;
      }
      // Fingers lead the forearm with the thumb inward, and flatten against a ledge.
      palm.rotation.set(free?1.35+swing*beat*.13:i===0?1.26:.58,free?side*.16:0,free?side*.11:0);
      if(brace>.001){
        wrist.position.lerp(this.offset.set(center+side*spacing*.72,restY+.17+(i===0?.014:0),restZ-.15),brace);
        wrist.rotation.x*=1-brace;wrist.rotation.y*=1-brace;wrist.rotation.z*=1-brace;
        palm.rotation.x=THREE.MathUtils.lerp(palm.rotation.x,1.63,brace);
        palm.morphTargetInfluences![0]*=1-brace;
      }
      const sleeve=this.forearms[i];
      const elbow=this.offset.set(center+side*(spacing+.13),restY-.25+.028*swing*beat,-.16);
      const towardsElbow=elbow.sub(wrist.position).normalize();
      sleeve.position.copy(wrist.position).addScaledVector(towardsElbow,.31);
      sleeve.quaternion.setFromUnitVectors(this.up,towardsElbow);
    }
  }

  private poseHammer(pose:BuildPose, center:number, spacing:number, restY:number, restZ:number,
    sway:number, reducedMotion:boolean) {
    const [left,right] = this.arms;
    const lift = pose.lift*TOOL_STROKE[this.mallet.toolId].lift*(reducedMotion ? .38 : 1);
    const strike = pose.strike;
    const aiming = pose.reach;
    const heldPitch = -.34 + .81*lift;
    right.rotation.set(THREE.MathUtils.lerp(heldPitch, -Math.PI/2, strike),
      .20+.29*aiming, -.09*(1-strike), 'YXZ');
    right.position.set(THREE.MathUtils.lerp(center+spacing,center+.126,aiming),
      restY-sway+.055*aiming+.063*lift, restZ-.18*aiming+.027*lift);

    // Land the shared mallet's striking face on the upper face of the supported brick.
    // Deriving the grip from the face keeps contact aligned as the viewport narrows.
    this.surfaceNormal.copy(this.up).applyQuaternion(left.quaternion);
    this.contact.copy(this.brick.position).applyQuaternion(left.quaternion).add(left.position)
      .addScaledVector(this.surfaceNormal,.0545*this.brick.scale.y);
    this.contact.x+=pose.sweep ?? 0;
    this.offset.copy(this.mallet.face).multiplyScalar(this.mallet.scale.x).applyQuaternion(right.quaternion);
    right.position.lerp(this.contact.sub(this.offset),strike);
  }

  render(renderer:THREE.WebGLRenderer,aspect:number) {
    if (this.camera.aspect!==aspect) { this.camera.aspect=aspect; this.camera.updateProjectionMatrix(); }
    const autoClear=renderer.autoClear;
    renderer.autoClear=false;
    renderer.clearDepth();
    renderer.render(this.scene,this.camera);
    renderer.autoClear=autoClear;
  }
}

export class PlayerView {
  readonly hands=new FirstPersonHands();
  private previous?:Vec3;private initialized=false;
  private assistWeight=0;
  private orbitAngle=0;
  private preferredClearFor=0;
  private probeAfter=0;
  private cameraYaw=0;private cameraPitch=0;
  private viewYaw=0;private viewPitch=0;private boom=new THREE.Vector3();
  private lookDirection = new THREE.Vector3(0, 0, -1);
  visible=false;perspective:Perspective='third';
  reels=false;
  reset(){this.initialized=false;this.previous=undefined;this.orbitAngle=this.preferredClearFor=this.probeAfter=0;}
  setPerspective(value:Perspective){if(this.perspective!==value){this.perspective=value;this.reset();}}
  buildRay(camera: THREE.PerspectiveCamera, eye: THREE.Vector3, ray: THREE.Ray) {
    // The framed camera can be below the aimed roof. Pick the highlighted cell along the builder's sightline.
    if (this.reels && this.perspective === 'third') {
      ray.set(eye, this.lookDirection);
    } else {
      ray.origin.copy(camera.position);
      camera.getWorldDirection(ray.direction);
    }
  }
  private openShoulder(eye:THREE.Vector3, ahead:THREE.Vector3, offset:THREE.Vector3, solid:SolidPoint, dt:number, grounded:boolean) {
    this.probeAfter-=dt;
    if(!grounded)this.preferredClearFor=0;
    if(this.probeAfter>0)return this.orbitAngle;
    // Only the choice of shoulder is cached. The final near-plane sweep still runs every frame.
    this.probeAfter=.10;
    const up=THREE.Object3D.DEFAULT_UP;
    const origins=eye.distanceToSquared(ahead)>.09 ? [eye,eye.clone().lerp(ahead,.5),ahead] : [eye];
    const clearance=(angle:number)=>{
      const arm=offset.clone().applyAxisAngle(up,angle);
      let length=arm.length();
      for(const origin of origins)length=Math.min(length,clipCamera(origin,origin.clone().add(arm),solid).distanceTo(origin));
      return length;
    };
    const preferred=clearance(0), fullLength=offset.length();
    const current=this.orbitAngle===0 ? preferred : clearance(this.orbitAngle);
    this.preferredClearFor=grounded && preferred>fullLength-.35 ? this.preferredClearFor+.10 : 0;
    if(this.orbitAngle!==0 && this.preferredClearFor>.65){
      this.orbitAngle=0;
    }else if(current<Math.min(3.8,fullLength*.8)){
      // Only search on obstruction. Choose the nearest open shoulder; retain it along the wall.
      let bestLength=current;
      for(const angle of [-Math.PI/4,Math.PI/4,-Math.PI/2,Math.PI/2,-3*Math.PI/4,3*Math.PI/4,Math.PI]){
        const length=clearance(angle);
        if(length>bestLength+.5){
          this.orbitAngle=angle;
          bestLength=length;
        }
        if(bestLength>=fullLength-.35)break;
      }
    }
    return this.orbitAngle;
  }
  update(camera:THREE.PerspectiveCamera,p:Body,yaw:number,pitch:number,dt:number,solid:SolidPoint,working=false,reducedMotion=false,work?:WorkVisual,assisted=false){
    this.visible=true;
    const previous=this.previous;
    const distance=previous?Math.hypot(p.x-previous.x,p.z-previous.z):0;
    this.previous={x:p.x,y:p.y,z:p.z};
    this.hands.update(dt,distance,p.grounded,working,reducedMotion,this.reels,work,camera.aspect,!!p.climbing);
    const eye=new THREE.Vector3(p.x,p.y+EYE_HEIGHT,p.z),first=this.perspective==='first';
    const fov=first ? 65 : (this.reels ? 65 : 58);
    if(camera.fov!==fov){camera.fov=fov;camera.updateProjectionMatrix();}
    if(first){camera.position.copy(eye);camera.rotation.set(pitch,yaw,0,'YXZ');}
    else{
      const easing=this.initialized&&!reducedMotion?blend(18,dt):1;
      this.viewYaw+=angleDelta(this.viewYaw,yaw)*easing;this.viewPitch+=(pitch-this.viewPitch)*easing;
      const direction=this.lookDirection.set(0,0,-1).applyEuler(new THREE.Euler(this.viewPitch,this.viewYaw,0,'YXZ'));
      // Open the view over the hammer shoulder. Keep the same framing while walking and working.
      const desiredWeight = Number(assisted);
      this.assistWeight += (desiredWeight-this.assistWeight)*(this.initialized ? blend(5,dt) : 1);
      const shoulderWidth = .75 + 1.65*this.assistWeight;
      const shoulder=new THREE.Vector3(Math.cos(this.viewYaw)*shoulderWidth,.55,-Math.sin(this.viewYaw)*shoulderWidth);
      const offset = direction.clone().multiplyScalar(-4.2 - .65*this.assistWeight);
      let lookAhead = 6;
      if (this.reels) {
        // Keep the camera above the courtyard when the builder looks up at a roof.
        const tilt = THREE.MathUtils.smoothstep(this.viewPitch, 0, 1);
        const orbit = new THREE.Euler(Math.min(this.viewPitch, .1), this.viewYaw, 0, 'YXZ');
        offset.set(0, 0, 6.2 + tilt * 3.5).applyEuler(orbit);
        lookAhead -= tilt * 4.4;
      }
      lookAhead = THREE.MathUtils.lerp(lookAhead,2.8,this.assistWeight);
      offset.add(shoulder);
      const probe=eye.clone();
      if(assisted){
        // Probe ahead while approaching a wall so there is time to turn towards the open side.
        if(p.grounded && previous && dt>0){
          const travel=new THREE.Vector3(p.x-previous.x,0,p.z-previous.z).multiplyScalar(1.15/dt).clampLength(0,4.7);
          probe.add(travel);
          probe.copy(clipCamera(eye,probe,solid));
        }
        const angle=this.openShoulder(eye,probe,offset,solid,dt,p.grounded);
        offset.applyAxisAngle(THREE.Object3D.DEFAULT_UP,angle);
        const bearing=Math.atan2(offset.x,offset.z);
        const previousBearing=Math.atan2(this.boom.x,this.boom.z);
        const rate=p.grounded ? 1.25*dt : 0;
        const nextBearing=this.initialized ? previousBearing+THREE.MathUtils.clamp(angleDelta(previousBearing,bearing),-rate,rate) : bearing;
        const radius=Math.hypot(offset.x,offset.z), oldRadius=Math.hypot(this.boom.x,this.boom.z);
        const nextRadius=this.initialized ? oldRadius+Math.min(4.5*dt,radius-oldRadius) : radius;
        this.boom.set(Math.sin(nextBearing)*nextRadius,THREE.MathUtils.lerp(this.boom.y,offset.y,easing),Math.cos(nextBearing)*nextRadius);
        if(previous && dt>0){
          // Ease the radius in ahead of a post or stair riser rather than waiting for the near plane to hit.
          const lead=new THREE.Vector3(p.x-previous.x,p.y-previous.y,p.z-previous.z).multiplyScalar(.30/dt).clampLength(0,1.45);
          probe.copy(eye).add(lead);
          if(lead.lengthSq()>.01){
            probe.copy(clipCamera(eye,probe,solid));
            const allowed=clipCamera(probe,probe.clone().add(this.boom),solid).distanceTo(probe);
            const length=this.boom.length();
            if(length>allowed && length>0)this.boom.multiplyScalar(THREE.MathUtils.lerp(1,allowed/length,blend(7,dt)));
          }
        }
        // A side view follows the builder more closely while an obstacle hides the usual shoulder.
        const offAxis=Math.abs(angleDelta(nextBearing,bearing-angle));
        lookAhead*=1-.76*THREE.MathUtils.smoothstep(offAxis,.35,1.4);
      }else{
        this.orbitAngle=this.preferredClearFor=this.probeAfter=0;
        this.boom.lerp(offset,easing);
      }
      // Smooth only the offset: camera and avatar share the same translation.
      // Obstructions shorten the boom immediately; reopening it eases out.
      camera.position.copy(clipCamera(eye,eye.clone().add(this.boom),solid));
      if(assisted && camera.position.distanceToSquared(eye)<.78*.78){
        // A corner may block the path between two open offsets. Emerge just outside the avatar
        // along the already swept ray, then ease out to full distance on subsequent frames.
        const safe=clipCamera(eye,eye.clone().add(offset),solid).sub(eye);
        if(safe.lengthSq()>1.2*1.2)camera.position.copy(eye).addScaledVector(safe,.85/safe.length());
      }
      this.boom.copy(camera.position).sub(eye);
      const focus=eye.clone().addScaledVector(direction,lookAhead);
      focus.y-=.34*this.assistWeight;
      if(assisted){
        // Clip the physical boom immediately but retain the horizon and limit changes in the
        // viewed direction. A jump must not restart an orbit before the builder lands.
        const aim=focus.sub(camera.position);
        const yawGoal=Math.atan2(-aim.x,-aim.z), pitchGoal=Math.atan2(aim.y,Math.hypot(aim.x,aim.z));
        if(!this.initialized){
          this.cameraYaw=yawGoal;this.cameraPitch=pitchGoal;
        }else if(p.grounded){
          this.cameraYaw+=THREE.MathUtils.clamp(angleDelta(this.cameraYaw,yawGoal),-1.35*dt,1.35*dt);
          this.cameraPitch+=THREE.MathUtils.clamp(pitchGoal-this.cameraPitch,-.85*dt,.85*dt);
        }
        camera.rotation.set(this.cameraPitch,this.cameraYaw,0,'YXZ');
      }else{
        camera.lookAt(focus);
        const forward=camera.getWorldDirection(new THREE.Vector3());
        this.cameraYaw=Math.atan2(-forward.x,-forward.z);this.cameraPitch=Math.asin(forward.y);
      }
    }
    this.initialized=true;
  }
}
