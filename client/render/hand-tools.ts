import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { ToolId } from '../../shared/tools.js';

/** Grip origin (0,0,0), handle points +Y; the front striking face points -Z. Dimensions in metres. */
export const MALLET_FACE = new THREE.Vector3(0, .27, -.125);

function geometryFor(tool: ToolId) {
  const parts: THREE.BufferGeometry[] = [];
  const color = new THREE.Color();
  function part(geometry: THREE.BufferGeometry, tint: number, faceTint?: number) {
    const flat = geometry.index ? geometry.toNonIndexed() : geometry;
    if (flat !== geometry) geometry.dispose();
    const normals = flat.getAttribute('normal');
    const colors = new Float32Array(normals.count * 3);
    for (let i = 0; i < normals.count; i++) {
      color.setHex(faceTint && Math.abs(normals.getZ(i)) > .94 ? faceTint : tint);
      color.toArray(colors, i * 3);
    }
    flat.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    parts.push(flat);
  }
  const cylinder = (top: number, base: number, length: number, y: number, color: number) =>
    part(new THREE.CylinderGeometry(top, base, length, 8).translate(0,y,0),color);
  const slab = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) =>
    part(new THREE.BoxGeometry(w,h,d).translate(x,y,z),color);

  if (tool === 'hammer' || tool === 'mallet') {
    const wood = tool === 'mallet';
    cylinder(.025,.032,.342,.099,wood ? 0xc58a4d : 0xb68050);
    cylinder(.032,.033,.027,-.051,0x745035);
    cylinder(.034,.030,.036,.195,wood ? 0x926327 : 0xb59c65);
    const outline = new THREE.Shape();
    const w = wood ? .078 : .059, h = wood ? .067 : .052, chamfer = wood ? .018 : .012;
    outline.moveTo(-w+chamfer,-h);
    outline.lineTo(w-chamfer,-h); outline.lineTo(w,-h+chamfer);
    outline.lineTo(w,h-chamfer); outline.lineTo(w-chamfer,h);
    outline.lineTo(-w+chamfer,h); outline.lineTo(-w,h-chamfer);
    outline.lineTo(-w,-h+chamfer); outline.closePath();
    const head = new THREE.ExtrudeGeometry(outline, {
      depth: wood ? .187 : .234, bevelEnabled: true, bevelThickness: .008, bevelSize: .008, bevelSegments: 1
    });
    part(head.center().translate(0,.27,0), wood ? 0xb67c3f : 0x586269, wood ? 0xe1b875 : 0xc3cbc8);
    if (wood) slab(.06,.006,.045,0,.343,0,0x775333);
  } else if (tool === 'trowel') {
    cylinder(.025,.032,.195,.025,0xa65d38);
    cylinder(.028,.031,.027,.119,0xc6a96c);
    part(new THREE.BoxGeometry(.024,.073,.023).rotateX(-.55).translate(0,.156,-.008),0x859194);
    // A pointed steel leaf, cranked away from the handle so the knuckles clear the mortar.
    const blade = new THREE.Shape();
    blade.moveTo(-.038,.181); blade.lineTo(.038,.181); blade.lineTo(.078,.214);
    blade.lineTo(.068,.263); blade.lineTo(0,.37); blade.lineTo(-.068,.263);
    blade.lineTo(-.078,.214); blade.closePath();
    part(new THREE.ExtrudeGeometry(blade,{depth:.011,bevelEnabled:false}).translate(0,0,-.039),0x687c80,0xc4d3cf);
    part(new THREE.BoxGeometry(.009,.125,.008).translate(0,.242,-.026),0x8faaa8);
  } else {
    cylinder(.023,.031,.240,.048,0x9e6136);
    slab(.137,.061,.052,0,.186,0,0xb4874c);
    slab(.141,.024,.056,0,.210,0,0x677775);
    // Separate bundles make the cut bristle edge visible in the silhouette of the brush.
    for(let i=0;i<7;i++){
      const x=(i-3)*.021;
      const length=.12-Math.abs(i-3)*.004;
      part(new THREE.BoxGeometry(.018,length,.038).rotateX(-.7).translate(x,.253,-.035),
        i%2 ? 0xd6ae68 : 0xe9c88c);
    }
  }
  const geometry = mergeGeometries(parts)!;
  for (const source of parts) source.dispose();
  return geometry;
}

export const TOOL_FACE: Record<ToolId, THREE.Vector3> = {
  hammer: MALLET_FACE,
  mallet: new THREE.Vector3(0,.27,-.1015),
  trowel: new THREE.Vector3(0,.247,-.039),
  brush: new THREE.Vector3(0,.287,-.0881905)
};

/** One mesh per hand. Changing the equipped tool releases its old GPU geometry. */
export class HandTool extends THREE.Group {
  toolId: ToolId = 'hammer';
  private mesh = new THREE.Mesh(geometryFor('hammer'), new THREE.MeshStandardMaterial({
    vertexColors:true, roughness:.72, metalness:.16
  }));
  constructor(){
    super();
    this.mesh.castShadow=true;
    this.add(this.mesh);
  }
  equip(tool: ToolId) {
    if (this.toolId===tool) return;
    const previous=this.mesh.geometry;
    this.mesh.geometry=geometryFor(tool);
    this.mesh.material.metalness=tool==='hammer'||tool==='trowel' ? .16 : .015;
    this.toolId=tool;
    previous.dispose();
  }
  get face() { return TOOL_FACE[this.toolId]; }
}
export const createMallet = () => new HandTool();
