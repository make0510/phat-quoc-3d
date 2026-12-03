import * as THREE from 'three';
import {OUTFITS,isOutfit,type OutfitId} from '../shared/outfits.js';
import {BuilderAction} from './construction.js';
import {AvatarWorkRig,PORTRAIT_SCALE} from './render/avatar-work.js';
import type {FaceExpression} from './render/facial-expressions.js';
import {SKIN_COLOR,clothMaterial,makeLeg} from './render/character-body.js';
import './wardrobe.css';

const expressions:Record<FaceExpression,string>={smile:'Mỉm cười',laugh:'Cười tươi',sad:'Buồn',annoyed:'Bực',pain:'Đau'};

export const wardrobeDialog=()=>`<dialog id="wardrobe" aria-labelledby="wardrobe-title">
  <header><h2 id="wardrobe-title">Nhân vật của bạn</h2><button type="button" data-close aria-label="Đóng">×</button></header>
  <div class="wardrobe-view" role="group" aria-label="Xem mô hình 3D">
    <canvas width="720" height="640" aria-label="Nhân vật 3D. Kéo ngang để xoay."></canvas>
    <div class="wardrobe-arrows"><button type="button" data-turn="-1" aria-label="Xoay trái">↶</button><button type="button" data-turn="1" aria-label="Xoay phải">↷</button></div>
  </div>
  <div class="wardrobe-tabs"><button type="button" data-view="face" aria-pressed="true">Chân dung</button>
    <button type="button" data-view="body" aria-pressed="false">Toàn thân</button></div>
  <label class="portrait-lock"><input type="checkbox" data-face-lock checked> Mặt luôn nhìn bạn khi xoay</label>
  <fieldset class="wardrobe-emotes"><legend>Thử biểu cảm</legend>${Object.entries(expressions).map(([id,label])=>`<button type="button" data-expression="${id}">${label}</button>`).join('')}</fieldset>
  <label for="avatar-outfit">Trang phục</label><select id="avatar-outfit">${Object.entries(OUTFITS).map(([id,p])=>`<option value="${id}">${p.name}</option>`).join('')}</select>
</dialog>`;

class PortraitPreview{
  readonly scene=new THREE.Scene();
  readonly character=new THREE.Group();
  readonly camera=new THREE.PerspectiveCamera(28,1,.025,8);
  readonly pants=clothMaterial(OUTFITS.indigo.pants);
  readonly shoes=clothMaterial(OUTFITS.indigo.shoe);
  readonly rig=new AvatarWorkRig(clothMaterial(OUTFITS.indigo.tunic),clothMaterial(SKIN_COLOR));
  readonly target=new THREE.WebGLRenderTarget(720,640);
  private readonly pixels=new Uint8Array(720*640*4);
  private readonly display=new ImageData(720,640);
  private readonly ctx:CanvasRenderingContext2D;
  private lastHeading=NaN;private lastOutfit?:OutfitId;private lastZoom='';private lastFace=false;private lastLock?:boolean;
  private lastExpressionFrame=0;
  constructor(canvas:HTMLCanvasElement){
    this.ctx=canvas.getContext('2d')!;
    this.target.texture.colorSpace=THREE.SRGBColorSpace;
    this.camera.aspect=720/640;this.camera.updateProjectionMatrix();
    this.scene.background=new THREE.Color('#d9dfd1');
    const sky=new THREE.HemisphereLight('#fff9ee','#b8b6a6',1.5);
    const key=new THREE.DirectionalLight('#fff6e6',1.42);key.position.set(1,2.2,-2);
    const rim=new THREE.DirectionalLight('#e9f4ff',.65);rim.position.set(-1.2,2,1.4);
    this.scene.add(sky,key,rim,this.character);
    const mat=document.createElement('canvas');mat.width=mat.height=128;
    const brush=mat.getContext('2d')!,shadow=brush.createRadialGradient(64,64,8,64,64,64);
    shadow.addColorStop(0,'rgba(44,47,35,.40)');shadow.addColorStop(1,'rgba(44,47,35,0)');
    brush.fillStyle=shadow;brush.fillRect(0,0,128,128);
    const grounding=new THREE.Mesh(new THREE.PlaneGeometry(.69,.47),new THREE.MeshBasicMaterial({
      map:new THREE.CanvasTexture(mat),transparent:true,depthWrite:false
    }));
    grounding.rotation.x=-Math.PI/2;grounding.position.y=.001;this.scene.add(grounding);
    this.character.add(this.rig.root,makeLeg(-1,this.pants,this.shoes),makeLeg(1,this.pants,this.shoes));
    const rest=new BuilderAction().update(0,false);
    rest.emptyHands=true;
    this.rig.update(1,0,{x:0,y:0,z:0},0,0,rest);
  }
  react(expression:FaceExpression){this.rig.react(expression);this.lastExpressionFrame=performance.now()-40;}
  reset(){this.rig.clearExpression();this.lastHeading=NaN;}
  draw(renderer:THREE.WebGLRenderer,heading:number,zoom:'face'|'body',outfit:OutfitId,faceLock:boolean){
    const mesh=this.rig.head.getObjectByName('portrait-sculpt') as THREE.Mesh<THREE.BufferGeometry,THREE.MeshStandardMaterial>;
    const faceReady=!!mesh?.material.map?.image;
    const now=performance.now(),animate=this.rig.expressionActive;
    if(this.lastHeading===heading&&this.lastZoom===zoom&&this.lastOutfit===outfit&&faceReady===this.lastFace&&this.lastLock===faceLock&&(!animate||now-this.lastExpressionFrame<40))return;
    if(animate){this.rig.updateFace((now-this.lastExpressionFrame)/1000);this.lastExpressionFrame=now;}
    this.lastHeading=heading;this.lastZoom=zoom;this.lastOutfit=outfit;this.lastFace=faceReady;this.lastLock=faceLock;
    this.rig.setOutfit(outfit);this.pants.color.set(OUTFITS[outfit].pants);this.shoes.color.set(OUTFITS[outfit].shoe);
    this.character.rotation.y=heading;
    const face=zoom==='face',y=face?1.432+.12*PORTRAIT_SCALE:.90;
    this.camera.position.set(0,y+(face?.015:.18),face?-.60*PORTRAIT_SCALE:-4.02);this.camera.lookAt(0,y,0);
    if(faceLock)this.rig.faceCamera(this.camera);
    else this.rig.head.rotation.set(0,0,0);
    this.target.samples=Math.min(4,renderer.capabilities.maxSamples);
    const previous=renderer.getRenderTarget();
    renderer.setRenderTarget(this.target);
    renderer.render(this.scene,this.camera);
    renderer.readRenderTargetPixels(this.target,0,0,720,640,this.pixels);
    renderer.setRenderTarget(previous);
    const line=720*4;
    for(let y=0;y<640;y++)this.display.data.set(this.pixels.subarray(y*line,(y+1)*line),(639-y)*line);
    this.ctx.putImageData(this.display,0,0);
  }
}

export class Wardrobe{
  readonly dialog=document.querySelector<HTMLDialogElement>('#wardrobe')!;
  private canvas=this.dialog.querySelector('canvas')!;
  private select=this.dialog.querySelector<HTMLSelectElement>('#avatar-outfit')!;
  private preview?:PortraitPreview;
  private heading=0;
  private faceLock=this.dialog.querySelector<HTMLInputElement>('[data-face-lock]')!;
  private view:'face'|'body'='face';
  constructor(selected:OutfitId,onChange:(id:OutfitId)=>void,onExpression:(expression:FaceExpression)=>void){
    this.select.value=selected;
    this.dialog.querySelector('[data-close]')!.addEventListener('click',()=>this.dialog.close());
    this.select.addEventListener('change',()=>{
      if(!isOutfit(this.select.value))return;
      onChange(this.select.value);
      this.setView('body');
    });
    for(const button of this.dialog.querySelectorAll<HTMLButtonElement>('[data-expression]'))button.addEventListener('click',()=>{
      const expression=button.dataset.expression as FaceExpression;
      this.preview?.react(expression);onExpression(expression);
    });
    for(const b of this.dialog.querySelectorAll<HTMLButtonElement>('[data-view]'))b.addEventListener('click',()=>this.setView(b.dataset.view==='body'?'body':'face'));
    for(const b of this.dialog.querySelectorAll<HTMLButtonElement>('[data-turn]'))b.addEventListener('click',()=>{this.heading+=Number(b.dataset.turn)*Math.PI/6;});
    let x=0,pointer=-1;
    this.canvas.addEventListener('pointerdown',e=>{if(pointer!==-1||e.button!==0)return;pointer=e.pointerId;x=e.clientX;this.canvas.setPointerCapture(pointer);});
    this.canvas.addEventListener('pointermove',e=>{if(e.pointerId===pointer){this.heading+=(e.clientX-x)*.011;x=e.clientX;}});
    this.canvas.addEventListener('lostpointercapture',()=>{pointer=-1;});
    this.dialog.addEventListener('keydown',e=>{
      if(e.target===this.select)return;
      if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();this.heading+=e.key==='ArrowLeft'?-.12:.12;}
    });
  }
  prepare(){
    this.preview??=new PortraitPreview(this.canvas);
    this.preview.reset();
    this.heading=0;this.faceLock.checked=true;this.setView('face');
  }
  private setView(view:'face'|'body'){
    this.view=view;
    for(const button of this.dialog.querySelectorAll<HTMLButtonElement>('[data-view]'))button.setAttribute('aria-pressed',String(button.dataset.view===view));
  }
  draw(renderer:THREE.WebGLRenderer,outfit:OutfitId){if(this.dialog.open)this.preview?.draw(renderer,this.heading,this.view,outfit,this.faceLock.checked);}
}
