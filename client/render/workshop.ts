import * as THREE from 'three';
import { ChunkRenderer } from './chunks.js';
import { meshChunk } from '../../shared/mesher.js';
import { key } from '../../shared/world.js';
import { UNIT, WORKSHOP, WorkshopWorld, rotatedCells, pieceCells, type Piece, type PieceRequest } from '../../shared/workshop.js';

export class WorkshopRenderer {
  group=new THREE.Group();chunks:ChunkRenderer;ghost:THREE.Mesh;outline:THREE.LineSegments;
  private readonly saved=new WorkshopWorld();
  private readonly visitor=new WorkshopWorld();
  private dirty=false;
  get state(){return this.group.visible?this.saved:this.visitor;}
  private previewKey='';
  constructor(active=true){
    this.group.visible=active;
    this.chunks=new ChunkRenderer(this.saved.voxels);this.chunks.group.scale.setScalar(UNIT);this.group.add(this.chunks.group);
    this.ghost=new THREE.Mesh(new THREE.BufferGeometry(),new THREE.MeshStandardMaterial({color:'#b3dfb2',emissive:'#75ab80',emissiveIntensity:.3,transparent:true,opacity:.5,depthWrite:false}));this.ghost.renderOrder=3;
    this.outline=new THREE.LineSegments(new THREE.BufferGeometry(),new THREE.LineBasicMaterial({color:'#eff5be',transparent:true,opacity:.9}));this.outline.renderOrder=4;this.group.add(this.ghost,this.outline);this.preview(null);
    const lines:number[]=[];for(let x=WORKSHOP.minX;x<=WORKSHOP.maxX;x+=.5)lines.push(x,1.012,WORKSHOP.minZ,x,1.012,WORKSHOP.maxZ);for(let z=WORKSHOP.minZ;z<=WORKSHOP.maxZ;z+=.5)lines.push(WORKSHOP.minX,1.012,z,WORKSHOP.maxX,1.012,z);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));this.group.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:'#748875',transparent:true,opacity:.23})));
    const border=new THREE.BufferGeometry().setFromPoints([[WORKSHOP.minX,WORKSHOP.minZ],[WORKSHOP.maxX,WORKSHOP.minZ],[WORKSHOP.maxX,WORKSHOP.maxZ],[WORKSHOP.minX,WORKSHOP.maxZ]].map(([x,z])=>new THREE.Vector3(x,1.02,z)));
    this.group.add(new THREE.LineLoop(border,new THREE.LineBasicMaterial({color:'#af9054'})));
  }
  setActive(active:boolean){
    if(this.group.visible===active)return;
    this.group.visible=active;this.preview(null);
    if(active&&this.dirty){this.chunks.rebuildAll();this.dirty=false;}
  }
  reset(pieces:Piece[]){
    if(!pieces.length&&!this.saved.pieces.size)return;
    this.saved.clear();for(const p of pieces)this.saved.add(p);
    if(this.group.visible)this.chunks.rebuildAll();else this.dirty=true;
  }
  update(p:Piece,remove=false){
    if(remove)this.saved.remove(p.id);else this.saved.add(p);
    if(this.group.visible)this.chunks.updateCells(pieceCells(p));else this.dirty=true;
  }
  preview(p:Omit<PieceRequest,'requestId'>|null,valid=true,removing=false){
    this.ghost.visible=this.outline.visible=!!p;if(!p)return;
    const id=`${p.piece}:${p.rotation}`;
    if(this.previewKey!==id){
      this.previewKey=id;const cells=rotatedCells(p.piece,p.rotation),map=new Map(cells.map(c=>[key(c.x,c.y,c.z),3]));
      const data=meshChunk('0,0,0',map,()=>[1,1,1]),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(data.positions.map(n=>n*UNIT),3));g.setAttribute('normal',new THREE.Float32BufferAttribute(data.normals,3));g.setIndex(data.indices);
      this.ghost.geometry.dispose();this.ghost.geometry=g;this.outline.geometry.dispose();this.outline.geometry=new THREE.EdgesGeometry(g);
    }
    const color=removing?'#e2ac72':valid?'#b5e7aa':'#e69583';(this.ghost.material as THREE.MeshStandardMaterial).color.set(color);(this.outline.material as THREE.LineBasicMaterial).color.set(color);
    this.ghost.position.set(p.x*UNIT,p.y*UNIT+.004,p.z*UNIT);this.outline.position.copy(this.ghost.position);
  }
}
