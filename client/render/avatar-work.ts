import * as THREE from 'three';
import { PALETTE, type Vec3 } from '../../shared/world.js';
import type { WorkVisual } from '../construction.js';
import { angleDelta, blend } from '../movement.js';
import { createMallet, TOOL_STROKE } from './build-motion.js';
import type { VehiclePose } from '../../shared/vehicles.js';
import { CAR_SEATS, DRIVER_X, DRIVER_Z, CYCLE_SEAT, cycleLean, cycleGrip, isCarModel, wheelGrip } from './driver-seat.js';

import { FacePerformance, type FaceExpression } from './facial-expressions.js';
import {createPortraitHead} from './portrait-head.js';
import {clothMaterial,colorOutfit,cockpitSleeve,forearm,humanPalm,jacket,upperArm} from './character-body.js';
import {OUTFITS,type OutfitId} from '../../shared/outfits.js';
import { BroomKit, broomGesture } from './banyan-tools.js';

const down = new THREE.Vector3(0, -1, 0);
export const PORTRAIT_SCALE=1.47;
const neckPivot=.045;
const upperLength = .32, foreLength = .31;
const brickOffset = new THREE.Vector3(.105, .067, -.018);
const brickHalfHeight = .085;
const faceDown = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, .55, 0, 'YXZ'));

/** Solve the elbow in torso space and counter-rotate the wrist to preserve the tool orientation. */
class Arm {
  readonly shoulder = new THREE.Group();
  readonly elbow = new THREE.Group();
  readonly grip = new THREE.Group();
  readonly upperSleeve:THREE.Mesh;
  readonly palm:THREE.Mesh;
  private nearSleeve?:THREE.Mesh;
  private direction = new THREE.Vector3();
  private pole = new THREE.Vector3();
  private upper = new THREE.Vector3();
  private fore = new THREE.Vector3();
  private foreRotation = new THREE.Quaternion();

  constructor(root: THREE.Group, private side: number, cloth: THREE.Material, skin: THREE.Material, edge:THREE.Material) {
    this.shoulder.position.set(side * .193, .638, 0);
    this.elbow.position.y = -upperLength;
    this.grip.position.y = -foreLength;
    this.grip.name=side<0?'left-palm':'right-palm';
    root.add(this.shoulder);
    this.shoulder.add(this.elbow);
    this.elbow.add(this.grip);
    this.upperSleeve=upperArm(cloth);
    this.shoulder.add(this.upperSleeve);
    this.elbow.add(forearm(cloth,skin,edge));
    this.palm=humanPalm(side,skin);this.grip.add(this.palm);
  }

  cockpit(bicycle:boolean){
    this.upperSleeve.visible=!bicycle;
    if(bicycle&&!this.nearSleeve){
      this.nearSleeve=cockpitSleeve(this.upperSleeve.material as THREE.Material);
      this.elbow.add(this.nearSleeve);
    }
    if(this.nearSleeve)this.nearSleeve.visible=bicycle;
  }

  aim(at: THREE.Vector3, gripRotation: THREE.Quaternion) {
    this.direction.subVectors(at, this.shoulder.position);
    const distance = THREE.MathUtils.clamp(this.direction.length(), .035, upperLength + foreLength - .0001);
    this.direction.normalize();
    this.pole.set(this.side * .61, -.26, .80);
    this.pole.addScaledVector(this.direction, -this.pole.dot(this.direction)).normalize();
    const along = (upperLength ** 2 - foreLength ** 2 + distance ** 2) / (2 * distance);
    const bend = Math.sqrt(Math.max(0, upperLength ** 2 - along ** 2));
    this.upper.copy(this.direction).multiplyScalar(along).addScaledVector(this.pole, bend);
    this.fore.copy(this.direction).multiplyScalar(distance).sub(this.upper);
    this.shoulder.quaternion.setFromUnitVectors(down, this.upper.normalize());
    this.foreRotation.setFromUnitVectors(down, this.fore.normalize());
    this.elbow.quaternion.copy(this.shoulder.quaternion).invert().multiply(this.foreRotation);
    this.grip.quaternion.copy(this.foreRotation).invert().multiply(gripRotation);
  }
}

/** Third-person upper body. Coordinates are relative to the hips, with -Z facing forward. */
export class AvatarWorkRig {
  readonly root = new THREE.Group();
  readonly chest:THREE.Mesh;
  readonly head = new THREE.Group();
  readonly edge=clothMaterial(OUTFITS.indigo.edging);
  private outfit?:OutfitId;
  readonly mallet = createMallet();
  readonly brick: THREE.Mesh<THREE.BoxGeometry, THREE.MeshStandardMaterial>;
  private broomKit:BroomKit;
  private left: Arm;
  private right: Arm;
  private targetPitch = 0;
  private readonly poleUp=new THREE.Vector3(0,1,0);
  private readonly face:FacePerformance;
  private readonly headCenter=new THREE.Vector3();
  private readonly headBasis=new THREE.Quaternion();
  private readonly headAim=new THREE.Quaternion();
  private readonly headAngles=new THREE.Euler(0,0,0,'YXZ');
  private faceYaw=0;
  private blinkTime=1.7+Math.random()*2;
  private materialId = -1;
  private mantle = 0;
  private idle = new THREE.Vector3();
  private workPoint = new THREE.Vector3(.015, .47, -.413);
  private desiredPoint = new THREE.Vector3();
  private grip = new THREE.Vector3();
  private contactGrip = new THREE.Vector3();
  private localTarget = new THREE.Vector3();
  private inverseTorso = new THREE.Quaternion();
  private angles = new THREE.Euler(0, 0, 0, 'YXZ');
  private idleRotation = new THREE.Quaternion();
  private workRotation = new THREE.Quaternion();

  constructor(readonly cloth: THREE.MeshStandardMaterial, skin: THREE.Material) {
    this.root.position.y = .68;
    this.chest=jacket(this.root,cloth,this.edge,skin);
    this.head.position.set(0,.752+neckPivot*PORTRAIT_SCALE,-.006);
    this.head.scale.setScalar(PORTRAIT_SCALE);
    const portrait=createPortraitHead();portrait.position.y=-neckPivot;
    this.head.add(portrait);
    this.face=new FacePerformance(portrait,portrait.getObjectByName('portrait-eyelids') as THREE.Mesh);
    this.root.add(this.head);
    this.left = new Arm(this.root, -1, cloth, skin,this.edge);
    this.right = new Arm(this.root, 1, cloth, skin,this.edge);
    this.right.grip.add(this.mallet);
    this.broomKit=new BroomKit(this.right.grip,this.left.grip);
    this.brick = new THREE.Mesh(new THREE.BoxGeometry(.265, brickHalfHeight * 2, .20), new THREE.MeshStandardMaterial());
    this.brick.position.copy(brickOffset);
    this.brick.castShadow = true;
    this.brick.visible = false;
    this.left.grip.add(this.brick);
  }

  /** Presentation only. Each viewer sees the face while the torso, aim and tool stay in world space. */
  faceCamera(camera:THREE.Camera){
    if(!this.head.visible)return;
    this.root.updateWorldMatrix(true,false);
    this.headCenter.copy(this.head.position);
    this.headCenter.y+=.080*PORTRAIT_SCALE;
    this.headCenter.applyMatrix4(this.root.matrixWorld);
    const dx=camera.position.x-this.headCenter.x,dy=camera.position.y-this.headCenter.y,dz=camera.position.z-this.headCenter.z;
    const horizontal=Math.hypot(dx,dz);
    if(horizontal<.0001&&Math.abs(dy)<.0001)return;
    if(horizontal>.001)this.faceYaw=Math.atan2(-dx,-dz);
    this.headAngles.set(THREE.MathUtils.clamp(Math.atan2(dy,horizontal),-1.53,1.53),this.faceYaw,0,'YXZ');
    this.headAim.setFromEuler(this.headAngles);
    this.root.getWorldQuaternion(this.headBasis).invert();
    this.head.quaternion.copy(this.headBasis).multiply(this.headAim);
  }

  react(expression:FaceExpression){this.face.play(expression);}
  clearExpression(){this.face.clear();}
  get expressionActive(){return this.face.active;}

  updateFace(dt:number){
    this.blinkTime-=dt;
    if(this.blinkTime<-.17)this.blinkTime=2.6+Math.random()*3.1;
    const t=-this.blinkTime;
    const blink=t<=0?0:t<.058?t/.058:Math.max(0,1-(t-.058)/.112);
    this.face.update(dt,blink);
  }

  setOutfit(id:OutfitId){
    if(this.outfit===id)return;
    this.outfit=id;colorOutfit(id,this.cloth,this.edge);
    this.chest.getObjectByName('tunic-collar')!.visible=id!=='linen';
    this.chest.getObjectByName('linen-collar')!.visible=id==='linen';
    this.chest.getObjectByName('work-sash')!.visible=id==='brown';
    for(const arm of [this.left,this.right]){
      const length=id==='brown'?.54:id==='linen'?.81:1;
      const sleeve=arm.elbow.getObjectByName('forearm-sleeve')!;
      sleeve.scale.y=length;
      arm.elbow.getObjectByName('sleeve-cuff')!.position.y=.222*(1-length);
    }
  }
  setCockpit(first:boolean,bicycle:boolean){
    this.chest.visible=!first;
    this.left.cockpit(first&&bicycle);this.right.cockpit(first&&bicycle);
  }

  update(dt: number, gait: number, feet: Vec3, yaw: number, pitch: number, work?: WorkVisual, riding?:string, swingTilt=0, vehicle?:VehiclePose, locomotion?:{run:number;climbing:boolean}) {
    this.updateFace(dt);
    const broom=!riding ? work?.broom : undefined;
    this.broomKit.show(!!broom,broom?.load);
    const resting=!riding&&!broom&&!work?.ritual&&work?.emptyHands;
    this.left.palm.rotation.y=resting?-1.20:0;this.right.palm.rotation.y=resting?-1.20:0;
    const onBike=vehicle?.kind==='bicycle';
    const closing=blend(20,dt);
    const climbing=!!locomotion?.climbing&&!riding;
    this.mantle+=(Number(climbing)-this.mantle)*blend(climbing?18:10,dt);
    for(const arm of [this.left,this.right]){
      const grasp=resting ? .14 : (riding||broom||arm===this.right) ? .95 : work?.pose?.brick ? .70 : .27;
      const flex=arm.palm.morphTargetInfluences!;
      flex[0]+=(grasp-flex[0])*closing;
      arm.palm.rotation.x=onBike?1.40:riding?-.53:0;
      arm.palm.scale.z=onBike?-1:1;
      arm.palm.position.y=onBike?.024:0;
      arm.palm.rotation.z=riding||resting?0:(arm===this.right?.94:-.36);
      arm.palm.position.z=onBike?-.018:riding?.014:0;
    }
    this.mallet.visible=!riding&&!broom&&!work?.emptyHands;

    // Seated grips retain the room each vehicle was fitted for.
    this.left.shoulder.position.x=-(vehicle?.kind==='car'?.30:.193);
    this.right.shoulder.position.x=-this.left.shoulder.position.x;
    const shoulderReach=vehicle?.kind==='car'?-.065-.04*Math.abs(vehicle.steer):0;
    this.left.shoulder.position.z=this.right.shoulder.position.z=shoulderReach;
    this.left.shoulder.position.y=this.right.shoulder.position.y=.638;
    if(riding){
      this.brick.visible=false;
      if(vehicle){
        const model=vehicle.model,car=isCarModel(model),road=model==='road-bike';
        const {hip,scale,recline}=car?CAR_SEATS[model]:{hip:CYCLE_SEAT.hip,scale:1,recline:cycleLean(road)};
        this.root.rotation.set(recline,0,0);this.head.rotation.set(-recline*.68,0,0);
        this.inverseTorso.copy(this.root.quaternion).invert();
        this.idleRotation.copy(this.inverseTorso);
        if(!car)this.idleRotation.multiply(this.workRotation.setFromAxisAngle(this.poleUp,-.55*vehicle.steer));
        for(const side of [-1,1]){
          if(car)wheelGrip(model,side,vehicle.steer,this.grip);
          else cycleGrip(road,side,vehicle.steer,this.grip);
          this.grip.x-=car?DRIVER_X:0;this.grip.y-=hip;this.grip.z-=car?DRIVER_Z:.10;
          this.grip.multiplyScalar(1/scale).applyQuaternion(this.inverseTorso);
          const arm=side<0?this.left:this.right;
          if(!car){
            // Protract the outer shoulder as that grip moves away in a tight turn.
            const excess=Math.max(0,this.grip.distanceTo(arm.shoulder.position)-upperLength-foreLength+.016);
            arm.shoulder.position.addScaledVector(this.desiredPoint.copy(this.grip).sub(arm.shoulder.position).normalize(),Math.min(.095,excess));
          }
          arm.aim(this.grip,this.idleRotation);
        }
        return;
      }
      const swing=riding==='swing',slide=riding==='slide';
      // The seat faces +Z while the model faces local -Z. Lean around the hips to keep both hands on the moving ropes.
      this.root.rotation.set(swing ? -swingTilt : riding==='bicycle' ? -.16 : -.05,0,0);
      this.head.rotation.set(0,0,0);
      this.idleRotation.identity();
      const spread=swing ? .49 : slide ? .39 : .28;
      const height=swing ? .74 : slide ? .25 : .38;
      const forward=swing ? 0 : slide ? -.19 : -.43;
      this.left.aim(this.grip.set(-spread,height,forward),this.idleRotation);
      this.right.aim(this.grip.set(spread,height,forward),this.idleRotation);
      return;
    }
    if(work?.ritual){
      const {target,time}=work.ritual;
      const reach=time<.105?THREE.MathUtils.smoothstep(time,0,.105):1-THREE.MathUtils.smoothstep(time,.16,.43);
      this.localTarget.set(target.x-feet.x,target.y-feet.y-this.root.position.y,target.z-feet.z);
      this.localTarget.applyAxisAngle(this.poleUp,-yaw);
      this.root.rotation.set(-.07*reach,THREE.MathUtils.clamp(-this.localTarget.x,-.36,.36)*reach,0,'YXZ');
      this.head.rotation.set(-.10*reach,0,0);this.brick.visible=false;
      this.desiredPoint.copy(this.localTarget).sub(this.right.shoulder.position).clampLength(0,.60)
        .add(this.right.shoulder.position);
      this.grip.set(.22,.18,-.18).lerp(this.desiredPoint,reach);
      this.workRotation.setFromEuler(this.angles.set(-.7+.46*reach,.10,0));
      this.right.aim(this.grip,this.workRotation);
      this.idleRotation.identity();this.left.aim(this.grip.set(-.22,.07,-.11),this.idleRotation);return;
    }
    if(broom){
      const {arc,contact,pour}=broomGesture(broom);
      this.brick.visible=false;
      this.root.rotation.set(-.09-.12*contact,-.12*arc,-.025*contact,'YXZ');
      this.head.rotation.set(-.12-.06*contact,.08*arc,0);
      this.idleRotation.setFromEuler(this.angles.set(.49+.08*contact,.03,.12+.58*arc));
      // The handle rises in the middle of the arc so the fan glides along the paving.
      const gripLift=.09*contact*Math.max(0,1-1.4*Math.abs(arc));
      this.right.aim(this.grip.set(.29+.042*arc,.47-.095*contact+gripLift,-.19-.08*contact-gait*.045),this.idleRotation);
      this.workRotation.setFromEuler(this.angles.set(.28+.04*contact-1.12*pour,.04,-.07-.09*pour));
      this.left.aim(this.grip.set(-.32+.08*pour,.15-.055*contact+.39*pour,-.22-.005*contact+gait*.035-.14*pour),this.workRotation);
      return;
    }
    const pose = work?.pose;
    const equipped=work?.tool ?? 'hammer';
    this.mallet.equip(equipped);
    const tool = pose?.tool ?? 0, reach = pose?.reach ?? 0, lift = (pose?.lift ?? 0)*TOOL_STROKE[equipped].lift, strike = pose?.strike ?? 0;
    const target = work?.target;
    let turn = 0;
    if (target) {
      const dx = target.x - feet.x, dz = target.z - feet.z;
      turn = THREE.MathUtils.clamp(angleDelta(yaw, Math.atan2(-dx, -dz)), -.95, .95);
      pitch = Math.atan2(target.y - feet.y - 1.24, Math.max(.05, Math.hypot(dx, dz)));
    }
    const weight = blend(18, dt);
    const run=locomotion?.run??0,free=1-tool;
    const stride=gait*(.16+.075*run);
    const pump=Math.abs(gait)*run;
    this.left.shoulder.position.z+=gait*.031*free;
    this.right.shoulder.position.z-=gait*.031*free;
    this.left.shoulder.position.y+=Math.max(0,-gait)*.018*free;
    this.right.shoulder.position.y+=Math.max(0,gait)*.018*free;
    this.targetPitch += (THREE.MathUtils.clamp(pitch, -1.15, 1.15) - this.targetPitch) * weight;
    this.root.rotation.order = 'YXZ';
    this.root.rotation.y += (turn * tool + .065*gait*(1-tool) - this.root.rotation.y) * weight;
    this.root.rotation.x = (-.12 + this.targetPitch * .18) * tool-.09*pump*free-.17*this.mantle;
    this.root.rotation.z = -.018*gait*(1-tool);
    this.head.rotation.y = -.04*gait*(1-tool);
    this.head.rotation.x = (.06 + this.targetPitch * .25) * tool;
    this.head.rotation.z = .05 * lift;

    // Left palm seats the brick. Keep the work area within the physical reach of both arms.
    const height = Math.sin(this.targetPitch);
    this.desiredPoint.set(.015, .47 + .21 * height, -.413 + Math.max(0, -height) * .07);
    if (target) {
      // Aim at the actual site; distant voxels still use a reachable work area in that direction.
      this.localTarget.set(target.x - feet.x, target.y - feet.y - this.root.position.y, target.z - feet.z);
      this.angles.set(0, yaw, 0);
      this.inverseTorso.setFromEuler(this.angles).multiply(this.root.quaternion).invert();
      this.localTarget.applyQuaternion(this.inverseTorso);
      const approach = Math.min(1, .413 / Math.max(.1, -this.localTarget.z));
      this.desiredPoint.x = THREE.MathUtils.clamp(this.localTarget.x * approach, -.045, .045);
      this.desiredPoint.y = THREE.MathUtils.clamp(.55 + (this.localTarget.y - .55) * approach, .29, .75);
      const depth = -.413 + Math.max(0, .48 - this.desiredPoint.y) * .35;
      this.desiredPoint.z = THREE.MathUtils.clamp(this.localTarget.z, depth, -.25);
    }
    this.workPoint.lerp(this.desiredPoint, weight);
    this.idle.set(-.215+.023*Math.max(0,-gait),.043+.10*pump+.045*Math.max(0,-gait),-.055-.072*run+stride);
    this.grip.copy(this.workPoint).sub(brickOffset);
    this.grip.lerpVectors(this.idle, this.grip, reach);
    this.idleRotation.setFromEuler(this.angles.set((-.10+gait*.21)*free,-.10*free,-.04*gait*free));
    if(this.mantle>.001){
      this.grip.lerp(this.desiredPoint.set(-.214,.52,-.42),this.mantle);
      this.idleRotation.slerp(this.workRotation.setFromEuler(this.angles.set(1.45,0,-.06)),this.mantle);
    }
    this.left.aim(this.grip, this.idleRotation);
    const brick = pose?.kind === 'place' ? pose.brick : 0;
    this.brick.visible = brick > .002;
    this.brick.scale.setScalar(brick);
    if (work && this.materialId !== work.material) {
      this.materialId = work.material;
      this.brick.material.color.set(PALETTE[work.material] ?? '#b7956a');
    }

    // Arc the wrist up and out, then solve its landing point from the actual striking face.
    this.contactGrip.copy(this.mallet.face).applyQuaternion(faceDown).negate().add(this.workPoint);
    this.contactGrip.x += .041 + (pose?.sweep ?? 0);
    this.contactGrip.y += brickHalfHeight;
    this.idle.set((resting?.215:.25)-.023*Math.max(0,gait),.047+.11*pump+.045*Math.max(0,gait),-.058-.072*run-stride);
    this.grip.set(.365 + lift * .060, .485 + lift * .30 + .12 * height, -.27 + lift * .105);
    this.grip.lerp(this.contactGrip, strike).lerp(this.idle, 1 - tool);
    this.idleRotation.setFromEuler(work?.emptyHands
      ?this.angles.set(-.08-gait*.13,-.22,-.07)
      :this.angles.set(-.73-gait*.16,-.17,-.30));
    this.workRotation.setFromEuler(this.angles.set(-.78 + lift * .95, .28 - lift * .28, -.12 - lift * .28));
    this.workRotation.slerp(faceDown, strike).slerp(this.idleRotation, 1 - tool);
    if(this.mantle>.001){
      this.grip.lerp(this.desiredPoint.set(.214,.49,-.40),this.mantle);
      this.workRotation.slerp(this.idleRotation.setFromEuler(this.angles.set(1.45,0,.06)),this.mantle);
      for(const arm of [this.left,this.right]){
        arm.palm.rotation.y*=1-this.mantle;arm.palm.rotation.z*=1-this.mantle;
        arm.palm.morphTargetInfluences![0]*=1-this.mantle;
      }
      if(this.mantle>.12){this.mallet.visible=false;this.brick.visible=false;}
    }
    this.right.aim(this.grip, this.workRotation);
  }
}
