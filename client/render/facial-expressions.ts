import * as THREE from 'three';

export const FACE_EXPRESSIONS = ['smile', 'laugh', 'sad', 'annoyed', 'pain'] as const;
export type FaceExpression = typeof FACE_EXPRESSIONS[number];

const duration: Record<FaceExpression, number> = {smile:1.75, laugh:2.05, sad:2.25, annoyed:1.65, pain:1.5};
/** The short laugh has two jaw beats, the flinch peaks quickly, and expressions can crossfade. */
export class FacePerformance {
  private expression?:FaceExpression;
  private time=0;
  private readonly weights=new Float32Array(FACE_EXPRESSIONS.length);
  private readonly meshes:THREE.Mesh[]=[];
  private readonly cavities:THREE.Mesh[]=[];
  private readonly restPitch:number;
  constructor(private readonly portrait:THREE.Object3D,private readonly lids:THREE.Mesh){
    this.restPitch=portrait.rotation.x;
    portrait.traverse(node=>{
      if(!(node instanceof THREE.Mesh))return;
      if(node.name==='mouth-interior')this.cavities.push(node);
      if(node.morphTargetDictionary?.smile!==undefined)this.meshes.push(node);
    });
  }
  get active(){return this.expression!==undefined;}
  play(expression:FaceExpression){
    this.expression=expression;
    this.time=0;
  }
  clear(){
    this.expression=undefined;
    this.weights.fill(0);
    this.apply();
    this.lids.visible=false;
    this.lids.morphTargetInfluences!.fill(0);
  }
  private apply(){
    // The two frowns include a small procedural chin tuck.
    // Pitch the portrait below the camera-facing neck, independently of body aim.
    this.portrait.rotation.x=this.restPitch-THREE.MathUtils.degToRad(3.5*this.weights[3]+7.6*this.weights[4]);
    for(const mesh of this.meshes){
      const influences=mesh.morphTargetInfluences!;
      for(let i=0;i<this.weights.length;i++)influences[mesh.morphTargetDictionary![FACE_EXPRESSIONS[i]]]=this.weights[i];
    }
    // With the lips touching, the mouth lining has zero area. Skip the extra draw.
    for(const cavity of this.cavities)cavity.visible=this.weights[1]>.012;
  }
  update(dt:number,blink:number){

    if(this.expression){
      const mode=this.expression;
      this.time+=dt;
      if(this.time>=duration[mode]){
        this.clear();
      }else{
        const attack=mode==='pain'?.09:.16,release=Math.max(1.04,duration[mode]*.64);
        const envelope=THREE.MathUtils.smoothstep(this.time,0,attack)*(1-THREE.MathUtils.smoothstep(this.time,release,duration[mode]));
        // Hold the exact reference long enough to read. Only the end of a laugh pulses.
        const beat=mode==='laugh'&&this.time>1.04?1-.21*Math.sin((this.time-1.04)*Math.PI*3.4)**2:1;
        const blend=1-Math.exp(-30*dt);
        for(let i=0;i<FACE_EXPRESSIONS.length;i++){
          const target=FACE_EXPRESSIONS[i]===mode?envelope*beat:0;
          this.weights[i]+=(target-this.weights[i])*blend;
        }
        this.apply();
      }
    }
    // A spontaneous blink is suppressed while the eyes are already closed.
    const closure=blink*(1-this.weights[4]);
    this.lids.visible=closure>.004;
    this.lids.morphTargetInfluences![0]=THREE.MathUtils.clamp(closure,0,1);
  }
}
