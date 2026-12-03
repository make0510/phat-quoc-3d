import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createWorld, key, parseKey, type Vec3, type Block } from '../../shared/world.js';
import type { GameArea } from '../../shared/areas.js';
import { BANYAN_TREE, BANYAN_VIEW } from '../../shared/banyan.js';
import { Residents } from './residents.js';
import { BanyanGrove } from './banyan.js';
import type { Publication } from '../../shared/publication.js';
import { SceneBlocks } from './scene-blocks.js';
import { AreaSign } from './area-sign.js';
import { ChunkRenderer } from './chunks.js';
import { ArchitectureRenderer } from './architecture.js';
import { CAMPUS_VIEWS } from '../../shared/campus.js';
import { RideCamera } from './ride-camera.js';
import { OverviewInput } from './overview-input.js';
import { CAR_SEATS, DRIVER_Z, driverFoot, isCarModel, pedalCenter } from './driver-seat.js';
import { VehicleRenderer } from './vehicles.js';
import type { VehiclePose } from '../../shared/vehicles.js';
import { Landscape } from './landscape.js';
import { TempleInterior } from './temple-interior.js';
import { PLAY_RIDE_BY_ID, playRiderPose, swingAngle, type PlayKind, type PlayRidePose } from '../../shared/play-rides.js';
import { PROJECTS, type ProjectId } from '../../shared/architecture.js';
import { WorkshopRenderer } from './workshop.js';
import { WORKSHOP, WORKSHOP_VIEW, type Piece } from '../../shared/workshop.js';
import type { Body } from '../../shared/physics.js';
import { PlayerView } from './player-view.js';
import {clothMaterial,makeLeg,walkingLeg,SEATED_HIP,STANDING_HIP,SKIN_COLOR} from './character-body.js';
import {OUTFITS,readOutfit,type OutfitId} from '../../shared/outfits.js';
import { AvatarWorkRig } from './avatar-work.js';
import type { WorkVisual } from '../construction.js';
import { angleDelta, blend, WalkCycle } from '../movement.js';
import { frameReelsOverview, projectBounds, REELS_ASPECT, reelsBufferSize } from './reels.js';
type SceneSite='banyan-grove'|ProjectId|'workshop'|keyof typeof CAMPUS_VIEWS;
type Avatar={climbing:boolean;climbWeight:number;outfit?:OutfitId;pants:THREE.MeshStandardMaterial;shoe:THREE.MeshStandardMaterial;forward:number;strafe:number;run:number;ride?:VehiclePose;playKind?:PlayKind;seatedWeight?:number;swingTilt?:number;group:THREE.Group;target:THREE.Vector3;yaw:number;pitch:number;legs:THREE.Group[];rig:AvatarWorkRig;label:THREE.Sprite;grounded:boolean;walk:WalkCycle;work?:WorkVisual};
type Petal={mesh:THREE.Mesh;velocity:THREE.Vector3;age:number};
export class GameScene {
  scene=new THREE.Scene(); camera=new THREE.PerspectiveCamera(48,1,0.1,480);
  renderer:THREE.WebGLRenderer;
  world=createWorld();
  private blocks=new SceneBlocks(this.world);
  voxels=this.blocks.voxels;ghosts=this.blocks.ghosts;
  private showBlueprint=true;
  solid:ChunkRenderer;blueprint:ChunkRenderer;outline:THREE.LineSegments;
  avatars=new Map<string,Avatar>();petals:Petal[]=[];
  workshop=new WorkshopRenderer(false);
  readonly interior=new TempleInterior();
  readonly banyan=new BanyanGrove();
  readonly residents=new Residents();
  readonly areaSign=new AreaSign();
  playerView=new PlayerView();
  vehicles=new VehicleRenderer(this.voxels);
  rideCamera=new RideCamera();
  private driving=false;
  private pedal=new THREE.Vector3();
  private playingRide=false;
  private guideAge=10;
  private guideRing=new THREE.Mesh(new THREE.TorusGeometry(.54,.021,6,40),new THREE.MeshBasicMaterial({color:'#ebce8f',transparent:true,opacity:0,depthWrite:false,depthTest:false}));
  private petalGeometry=new THREE.SphereGeometry(0.1,6,4);
  private petalMaterial=new THREE.MeshStandardMaterial({color:'#f6c8b6',emissive:'#edc09f',emissiveIntensity:0.5,transparent:true,opacity:0.85});
  architecture:ArchitectureRenderer;landscape:Landscape;selectedProject:ProjectId='main-hall';
  readonly orbit:OrbitControls;
  readonly overviewInput:OverviewInput;
  private overviewId: SceneSite = 'main-hall';
  private recordingBounds = new Map<SceneSite, THREE.Box3>();
  constructor(private container:HTMLElement) {
    this.renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
    this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFSoftShadowMap;
    this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.ACESFilmicToneMapping;this.renderer.toneMappingExposure=1.05;
    container.append(this.renderer.domElement);this.renderer.domElement.setAttribute('aria-label','Thế giới 3D Chùa An Lạc');this.renderer.domElement.tabIndex=-1;
    this.scene.background=new THREE.Color('#a9cee0');this.scene.fog=new THREE.FogExp2('#bfced1',.0035);
    this.scene.add(new THREE.HemisphereLight('#e1efff','#819158',1.15));
    const sun=new THREE.DirectionalLight('#fff1d9',3.0);sun.position.set(-40,65,35);sun.castShadow=true;
    sun.shadow.mapSize.set(2048,2048);sun.shadow.camera.left=-66;sun.shadow.camera.right=66;sun.shadow.camera.top=60;sun.shadow.camera.bottom=-60;
    sun.shadow.camera.near=1;sun.shadow.camera.far=180;sun.shadow.normalBias=0.08;sun.shadow.bias=-0.00015;this.scene.add(sun);
    this.solid=new ChunkRenderer(this.voxels,false,this.voxels,k=>!this.world.roofCells.has(k)&&!this.world.shapes.has(k)&&this.voxels.get(k)!==11);
    this.blueprint=new ChunkRenderer(this.ghosts,true,new Map([...this.world.base,...this.world.blueprint]),k=>this.world.owners.get(k)===this.selectedProject);
    this.blueprint.group.visible=false;
    this.architecture=new ArchitectureRenderer(this.world,this.voxels);this.landscape=new Landscape();this.scene.add(this.architecture.group,this.landscape.group,this.vehicles.group,this.interior.group);
    this.landscape.workshopSign.visible=false;
    this.scene.add(this.residents.group,this.solid.group,this.blueprint.group,this.workshop.group,this.areaSign.group,this.banyan.group);
    this.outline=new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(1.014,1.014,1.014)),new THREE.LineBasicMaterial({color:'#fff0a5',depthTest:false,transparent:true,opacity:0.9}));
    this.outline.renderOrder=3;this.outline.visible=false;this.scene.add(this.outline);
    this.guideRing.visible=false;this.guideRing.renderOrder=4;this.scene.add(this.guideRing);
    this.orbit=new OrbitControls(this.camera,this.renderer.domElement);
    this.orbit.enablePan=true;
    this.orbit.screenSpacePanning=false;
    this.orbit.mouseButtons.RIGHT=THREE.MOUSE.ROTATE;
    this.orbit.panSpeed=.75;
    this.orbit.enableDamping=true;
    this.orbit.dampingFactor=.13;
    this.orbit.rotateSpeed=.65;
    this.orbit.zoomSpeed=.85;
    this.orbit.minPolarAngle=.13;
    this.orbit.maxPolarAngle=Math.PI/2;
    this.orbit.minDistance=.45;
    this.orbit.touches.TWO=THREE.TOUCH.DOLLY_ROTATE;
    this.overviewInput=new OverviewInput(this.orbit);
    this.overviewInput.bind(this.renderer.domElement);
    this.renderer.domElement.addEventListener('dblclick',event=>{
      if(!this.orbit.enabled||!this.vehicles.group.visible||event.button!==0)return;
      const box=this.renderer.domElement.getBoundingClientRect();
      const pointer=new THREE.Vector2((event.clientX-box.left)/box.width*2-1,1-(event.clientY-box.top)/box.height*2);
      const ray=new THREE.Raycaster();ray.setFromCamera(pointer,this.camera);
      const hit=this.vehicles.pickBody(ray);
      if(!hit)return;
      ray.far=hit.distance-.02;
      if(ray.intersectObjects([this.solid.group,this.architecture.group,this.landscape.group],true).length)return;
      this.overviewInput.inspect(hit.point);
    });
    this.overview();this.resize();
    new ResizeObserver(() => this.resize()).observe(container);
    window.addEventListener('resize',()=>this.resize());
  }
  get reels() { return this.playerView.reels; }
  setReels(active: boolean) {
    this.playerView.reels = active;
    this.playerView.reset();
    this.resize();
    if (!this.playerView.visible) this.positionOverview();
  }
  resize() {
    const frame = this.container.getBoundingClientRect();
    if (frame.width < 1 || frame.height < 1) return;
    const density = Math.min(window.devicePixelRatio || 1, 1.5);
    const size = this.reels ? reelsBufferSize(frame.width, frame.height, window.devicePixelRatio || 1) : frame;
    const ratio = this.reels ? 1 : density;
    const canvas = this.renderer.domElement;
    if (this.renderer.getPixelRatio() !== ratio ||
        canvas.width !== Math.floor(size.width * ratio) || canvas.height !== Math.floor(size.height * ratio)) {
      this.renderer.setDrawingBufferSize(size.width, size.height, ratio);
    }
    const aspect = this.reels ? REELS_ASPECT : frame.width / frame.height;
    if (this.camera.aspect !== aspect) {
      this.camera.aspect = aspect;
      this.camera.updateProjectionMatrix();
    }
  }
  overview(id:SceneSite=this.selectedProject) {
    this.driving=this.playingRide=false;this.rideCamera.reset();
    this.vehicles.setCockpit();
    this.orbit.enabled=true;
    this.overviewId = id;
    this.playerView.visible = false;
    this.playerView.reset();
    this.positionOverview();
  }
  private positionOverview() {
    this.overviewInput.cancelCloseup();
    const id = this.overviewId;
    const { view, center } = id === 'workshop'
      ? { view: WORKSHOP_VIEW, center: { x: -43, y: 3, z: 33 } }
      : id==='banyan-grove' ? BANYAN_VIEW
      : id==='parking'||id==='meditation-garden' ? CAMPUS_VIEWS[id] : PROJECTS.find(project => project.id === id)!;
    // Consume pending drag inertia before framing the newly selected site.
    this.orbit.enableDamping=false;
    this.orbit.update();
    this.orbit.enableDamping=true;
    this.camera.fov = 48;
    this.camera.updateProjectionMatrix();
    this.camera.position.set(view.x, view.y, view.z);
    this.camera.lookAt(center.x, center.y, center.z);
    let bounds = this.recordingBounds.get(id);
    if (!bounds) {
      bounds = id === 'workshop'
        ? new THREE.Box3(new THREE.Vector3(WORKSHOP.minX, WORKSHOP.minY, WORKSHOP.minZ),
            new THREE.Vector3(WORKSHOP.maxX, WORKSHOP.maxY, WORKSHOP.maxZ))
        : id==='banyan-grove' ? new THREE.Box3(new THREE.Vector3(BANYAN_TREE.x-9,1,BANYAN_TREE.z-8),new THREE.Vector3(BANYAN_TREE.x+10,12,BANYAN_TREE.z+9))
        : id==='parking' ? new THREE.Box3(new THREE.Vector3(-47,1,73),new THREE.Vector3(-12,10,94))
        : id==='meditation-garden' ? new THREE.Box3(new THREE.Vector3(20,1,75),new THREE.Vector3(39,12,90))
        : projectBounds(this.world.owners, id);
      this.recordingBounds.set(id, bounds);
    }
    if(this.reels)frameReelsOverview(this.camera,bounds,center);
    const focalPoint=new THREE.Vector3(center.x,center.y,center.z);
    const forward=this.camera.getWorldDirection(new THREE.Vector3());
    const depth=focalPoint.clone().sub(this.camera.position).dot(forward);
    this.orbit.target.copy(this.camera.position).addScaledVector(forward,depth);
    this.orbit.maxDistance=Math.min(300,depth*3.3);
    this.orbit.update();
    this.orbit.saveState();
  }
  adjustOverview(action:string){
    if(!this.orbit.enabled)return;
    if(action==='reset'){this.positionOverview();return;}
    if(action==='lower'||action==='raise')this.overviewInput.lift((action==='lower'?-1:1)*THREE.MathUtils.clamp(this.camera.position.y*.30,.4,5));
    if(action==='left'||action==='right')this.overviewInput.move((action==='left'?-1:1)*Math.PI/12,0,0);
    if(action==='in'||action==='out')this.overviewInput.move(0,0,(action==='in'?1:-1)*Math.log(.84));
    this.orbit.update();
  }
  get area(){return this.blocks.area;}
  get blueprintVisible(){return this.showBlueprint;}
  setBlueprintVisible(visible:boolean){
    this.showBlueprint=visible;this.blueprint.group.visible=this.area==='build'&&visible;
  }
  setArea(area:GameArea){
    if(area!==this.area)this.vehicles.tracks.clear();
    if(area===this.area)return;
    for(const id of this.playgroundClock.keys()){
      const ride=PLAY_RIDE_BY_ID.get(id);
      if(ride?.kind==='swing')this.architecture.poseSwing(ride,0);
    }
    this.playgroundClock.clear();
    this.updateBlockGeometry(this.blocks.setArea(area));
    this.setBlueprintVisible(this.showBlueprint);
    this.workshop.setActive(area==='build');
    this.landscape.workshopSign.visible=area==='build';
    this.areaSign.setArea(area);
    this.banyan.group.visible=area==='visit';
    this.outline.visible=false;this.guideRing.visible=false;this.guideAge=10;
    for(const petal of this.petals)this.scene.remove(petal.mesh);
    this.petals.length=0;
  }
  markTarget(block:Vec3){if(this.area!=='build')return;this.guideRing.position.set(block.x+.5,block.y+.5,block.z+.5);this.guideRing.visible=true;this.guideAge=0;}
  followRide(pose:VehiclePose,look:number,tilt:number,dt:number){
    this.driving=true;this.playingRide=false;this.orbit.enabled=false;this.playerView.visible=true;
    this.vehicles.setCockpit(this.playerView.perspective==='first'?pose.id:'');
    this.rideCamera.update(this.camera,pose,look,tilt,this.playerView.perspective,this.camera.aspect<1,dt,
      (x,y,z)=>this.voxels.has(key(Math.floor(x),Math.floor(y),Math.floor(z))));
  }
  followPlayer(p:Body,yaw:number,pitch:number,dt:number,working=false,work?:WorkVisual,assisted=false,seated=false){
    this.playingRide=seated;
    if(this.driving){this.driving=false;this.vehicles.setCockpit();this.rideCamera.reset();this.playerView.reset();}
    this.orbit.enabled=false;
    this.playerView.update(this.camera,p,yaw,pitch,dt,
      (x,y,z)=>this.workshop.state.solid(Math.floor(x/.25),Math.floor(y/.25),Math.floor(z/.25),this.voxels),
      working,matchMedia('(prefers-reduced-motion: reduce)').matches,work,assisted);
  }
  workshopOverview(){this.guideRing.visible=false;this.overview('workshop');}
  selectProject(id:ProjectId){this.selectedProject=id;if(this.area==='build')this.blueprint.rebuildAll();}
  projectOpen(id:ProjectId){return this.blocks.isOpen(id);}
  publish(entry:Publication){this.updateBlockGeometry(this.blocks.publish(entry));}
  projectProgress(id:ProjectId){return this.blocks.projectProgress(id);}
  reset(blocks:Block[],pieces:Piece[]=[]) {
    for(const id of this.playgroundClock.keys()){
      const ride=PLAY_RIDE_BY_ID.get(id);
      if(ride?.kind==='swing')this.architecture.poseSwing(ride,0);
    }
    this.playgroundClock.clear();
    this.workshop.reset(pieces);
    this.updateBlockGeometry(this.blocks.reset(blocks));
  }
  private updateBlockGeometry(changed:string[]){
    if(!changed.length)return;
    for(const k of changed)this.architecture.update(k);
    const cells=changed.map(parseKey);
    this.solid.updateCells(cells);this.blueprint.updateCells(cells);
  }
  setBlock(block:Block,remove=false) {
    this.updateBlockGeometry(this.blocks.setBlock(block,remove));
  }
  target(p:Vec3|null,valid=true) {this.outline.visible=this.area==='build'&&!!p;if(p)this.outline.position.set(p.x+0.5,p.y+0.5,p.z+0.5);(this.outline.material as THREE.LineBasicMaterial).color.set(valid?'#fff2a6':'#e6a184');}
  bloom(p:Vec3) {
    if(this.area!=='build'||this.petals.length>180)return;
    for(let i=0;i<10;i++) {
      const a=i/10*Math.PI*2;const mesh=new THREE.Mesh(this.petalGeometry,this.petalMaterial);
      mesh.scale.set(1,2.5,0.6);mesh.position.set(p.x+0.5,p.y+1.05,p.z+0.5);mesh.rotation.set(0,a,a);
      this.scene.add(mesh);this.petals.push({mesh,velocity:new THREE.Vector3(Math.cos(a)*0.6,0.8+Math.random()*0.4,Math.sin(a)*0.6),age:0});
    }
  }
  private playgroundClock=new Map<string,{rider:string;time:number}>();
  syncPlayRides(rides:Iterable<PlayRidePose>,dt:number){
    for(const state of rides){
      const previous=this.playgroundClock.get(state.id),definition=PLAY_RIDE_BY_ID.get(state.id);
      if(!definition)continue;
      if(!state.rider){
        if(previous&&state.kind==='swing')this.architecture.poseSwing(definition,0);
        this.playgroundClock.delete(state.id);
        continue;
      }
      const time=previous?.rider===state.rider
        ? Math.max(state.elapsed-.065,Math.min(previous.time+dt,state.elapsed+.04)) : state.elapsed;
      if(previous){previous.time=time;previous.rider=state.rider;}
      else this.playgroundClock.set(state.id,{rider:state.rider,time});
      if(state.kind==='swing')this.architecture.poseSwing(definition,swingAngle(time));
    }
  }
  playRiderPose(id:string){
    const clock=this.playgroundClock.get(id);
    return clock ? playRiderPose(id,clock.time) : undefined;
  }
  avatar(id:string,name:string,pos:Vec3&{climbing?:boolean;seatedWeight?:number;swingTilt?:number},yaw:number,_building=false,own=false,grounded=true,pitch=0,work?:WorkVisual,ride?:VehiclePose,playKind?:PlayKind,outfit:OutfitId='indigo') {
    let a=this.avatars.get(id);
    if(!a) {
      const group=new THREE.Group(),cloth=clothMaterial(OUTFITS.indigo.tunic);
      const skin=clothMaterial(SKIN_COLOR),pants=clothMaterial(OUTFITS.indigo.pants),shoe=clothMaterial(OUTFITS.indigo.shoe);
      const rig=new AvatarWorkRig(cloth,skin);group.add(rig.root);
      const left=makeLeg(-1,pants,shoe),right=makeLeg(1,pants,shoe);group.add(left,right);
      const canvas=document.createElement('canvas');canvas.width=384;canvas.height=80;const ctx=canvas.getContext('2d')!;
      ctx.fillStyle='rgba(43,66,50,.85)';ctx.beginPath();ctx.roundRect(0,0,384,74,26);ctx.fill();ctx.fillStyle='#fff8df';ctx.textAlign='center';ctx.font='500 30px system-ui';ctx.fillText(name,192,48);
      const texture=new THREE.CanvasTexture(canvas);const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:texture,depthTest:false}));sprite.scale.set(2.2,.46,1);sprite.position.y=2.45;group.add(sprite);
      group.position.set(pos.x,pos.y,pos.z);group.rotation.y=yaw;this.scene.add(group);
      a={climbing:false,climbWeight:0,group,pants,shoe,forward:1,strafe:0,run:0,target:new THREE.Vector3(),yaw,pitch,legs:[left,right],rig,label:sprite,grounded,walk:new WalkCycle()};this.avatars.set(id,a);
    }
    const style=readOutfit(outfit);
    if(style!==a.outfit){a.outfit=style;a.rig.setOutfit(style);a.pants.color.set(OUTFITS[style].pants);a.shoe.color.set(OUTFITS[style].shoe);}
    a.target.set(pos.x,pos.y,pos.z);a.yaw=yaw;a.pitch=pitch;a.work=work;a.grounded=grounded;a.climbing=!!pos.climbing&&!ride&&!playKind;a.ride=ride;a.playKind=playKind;
    a.seatedWeight=pos.seatedWeight??1;a.swingTilt=pos.swingTilt;
    if(ride&&isCarModel(ride.model)){
      const {hip,scale}=CAR_SEATS[ride.model];
      a.group.scale.setScalar(scale);a.target.y=ride.y+hip-.68*scale;
    }else {a.group.scale.setScalar(1);if(ride?.kind==='bicycle')a.target.y=ride.y+.26;}
    a.rig.head.visible=!((ride||playKind)&&own&&this.playerView.visible&&this.playerView.perspective==='first');
    a.rig.setCockpit(!!ride&&own&&this.playerView.visible&&this.playerView.perspective==='first',ride?.kind==='bicycle');
    a.group.visible=!!ride||!!playKind||!(own&&this.playerView.visible&&this.playerView.perspective==='first');a.label.visible=!own&&!this.reels;
  }
  removeAvatar(id:string) {
    const a=this.avatars.get(id);if(!a)return;this.scene.remove(a.group);
    const materials=new Set<THREE.Material>();
    a.group.traverse(obj=>{
      if(obj instanceof THREE.Mesh&&!obj.geometry.userData.portraitShared)obj.geometry.dispose();
      if(obj instanceof THREE.Mesh||obj instanceof THREE.Sprite)
        for(const m of Array.isArray(obj.material)?obj.material:[obj.material])materials.add(m);
    });
    for(const mat of materials){
      if(mat.userData.portraitShared)continue;
      const map=(mat as THREE.MeshStandardMaterial).map;
      if(map&&!map.userData.portraitShared)map.dispose();
      mat.dispose();
    }
    this.avatars.delete(id);
  }
  render(dt:number,time:number) {
    this.residents.update(performance.now(),this.area,this.projectOpen('reading-porch'),this.camera.position);
    if(this.banyan.group.visible)this.banyan.update(dt);
    this.guideAge+=dt;this.guideRing.visible=this.area==='build'&&!this.reels&&this.playerView.visible&&this.guideAge<1.25;
    if(this.guideRing.visible){
      this.guideRing.quaternion.copy(this.camera.quaternion);
      const distance=this.guideRing.position.distanceTo(this.camera.position);
      this.guideRing.scale.setScalar(Math.min(1,distance*.21)*(1+this.guideAge*.10));
      this.guideRing.material.opacity=.42*THREE.MathUtils.smoothstep(this.guideAge,0,.18)*(1-THREE.MathUtils.smoothstep(this.guideAge,.24,1.25));
    }
    if(this.orbit.enabled)this.overviewInput.update(dt);
    for(const a of this.avatars.values()) {
      const dx=a.target.x-a.group.position.x,dz=a.target.z-a.group.position.z,moved=Math.hypot(dx,dz);
      const gait=a.walk.update(a.ride||a.playKind?0:moved,a.grounded,dt);
      if(moved>.00005&&moved<1){
        const sn=Math.sin(a.yaw),cs=Math.cos(a.yaw),weight=blend(18,dt);
        a.forward+=((-(sn*dx+cs*dz)/moved)-a.forward)*weight;
        a.strafe+=((cs*dx-sn*dz)/moved-a.strafe)*weight;
      }
      a.run+=(THREE.MathUtils.smoothstep(moved/Math.max(.001,dt),1.9,6.6)-a.run)*blend(12,dt);
      a.group.position.copy(a.target);
      a.group.rotation.y=a.ride?a.yaw:a.group.rotation.y+angleDelta(a.group.rotation.y,a.yaw)*blend(18,dt);
      a.climbWeight+=((a.climbing?1:0)-a.climbWeight)*blend(13,dt);
      a.legs.forEach((leg,i)=>{
        const knee=leg.userData.knee as THREE.Group,side=i===0?-1:1;
        const seated=!!a.ride||!!a.playKind;
        leg.position.x=side*(a.ride?.kind==='bicycle'?.11:seated?.16:.099);
        leg.position.y=seated?SEATED_HIP:STANDING_HIP;
        // The lower body in a vehicle uses its measured deck and pedal lengths.
        (leg.userData.thigh as THREE.Mesh).scale.y=seated?.31/.392:1;
        (leg.userData.calf as THREE.Mesh).scale.y=seated?.34/.36:1;
        knee.position.y=seated?-.31:-.392;
        (leg.userData.ankle as THREE.Group).position.y=seated?-.34:-.36;
        leg.rotation.z=0;
        (leg.userData.ankle as THREE.Group).rotation.x=0;
        if(a.ride){
          const model=a.ride.model,car=isCarModel(model);
          const pedal=car?driverFoot(model,side,this.pedal):pedalCenter(side,this.vehicles.pedalPhase(a.ride.id),this.pedal);
          const down=car?(CAR_SEATS[model].hip-pedal.y)/CAR_SEATS[model].scale:.94-(pedal.y+.039);
          const forward=car?(DRIVER_Z-pedal.z)/CAR_SEATS[model].scale:.10-pedal.z;
          const distance=THREE.MathUtils.clamp(Math.hypot(down,forward),.04,.6499);
          const bend=Math.acos(THREE.MathUtils.clamp((distance*distance-.31**2-.34**2)/(.62*.34),-1,1));
          leg.rotation.x=Math.atan2(forward,down)+Math.atan2(.34*Math.sin(bend),.31+.34*Math.cos(bend));
          knee.rotation.x=-bend;
        }else if(a.playKind){
          const weight=a.seatedWeight??1;
          leg.rotation.x=(a.playKind==='slide'?1.32:1.15)*weight;
          knee.rotation.x=(a.playKind==='slide'?-.38:-1.13)*weight;
        }else{
          walkingLeg(leg,side,a.walk.phase,a.walk.weight,a.run,a.grounded,a.forward,a.strafe,a.walk.stepLength);
          leg.rotation.x+=(side<0?.95:.40)*a.climbWeight;
          knee.rotation.x-=(side<0?1.32:.64)*a.climbWeight;
        }
      });
      a.rig.root.position.y=SEATED_HIP+(!a.ride&&!a.playKind&&a.grounded&&!a.work?.broom?(a.legs[0].position.y-STANDING_HIP)*.72:0);
      if(a.group.visible){
        a.rig.update(dt,gait*Math.sign(a.forward||1),a.target,a.group.rotation.y,a.pitch,a.work,a.ride?.kind??a.playKind,a.swingTilt,a.ride,a);
        a.rig.faceCamera(this.camera);
      }else if(a.rig.expressionActive)a.rig.updateFace(dt);
    }
    for(let i=this.petals.length-1;i>=0;i--){const p=this.petals[i];p.age+=dt;p.mesh.position.addScaledVector(p.velocity,dt);p.mesh.rotation.z+=dt;p.mesh.scale.multiplyScalar(Math.exp(-dt*.55));if(p.age>2.5){this.scene.remove(p.mesh);this.petals.splice(i,1);}}
    this.interior.update(dt);this.landscape.update(time);this.renderer.render(this.scene,this.camera);
    if(!this.driving&&!this.playingRide&&this.playerView.visible&&this.playerView.perspective==='first')this.playerView.hands.render(this.renderer,this.camera.aspect);
  }
}
