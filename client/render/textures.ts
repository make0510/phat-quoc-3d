import * as THREE from 'three';
let atlas:THREE.CanvasTexture|undefined;
const noise=(x:number,y:number)=>{const v=Math.sin(x*127.1+y*311.7)*43758.5453;return v-Math.floor(v);};
// All textures are original procedural drawings, served without any external assets.
export function voxelAtlas() {
  if(atlas)return atlas;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1024;const ctx=canvas.getContext('2d')!;
  for(let m=1;m<=16;m++){
    const ox=(m-1)%4*256,oy=Math.floor((m-1)/4)*256;
    ctx.save();ctx.translate(ox,oy);ctx.fillStyle='#e5e1d7';ctx.fillRect(0,0,256,256);
    for(let i=0;i<3500;i++){const x=noise(i,m)*256,y=noise(m,i)*256;ctx.fillStyle=`rgba(${noise(i+3,m)>.5?'255,255,255':'35,29,20'},${.02+noise(i,2)*.09})`;ctx.fillRect(x,y,1+noise(i,3)*3,1);}
    if(m===3||m===4||m===6){
      const h=m===6?32:128;
      for(let y=0;y<256;y+=h){const offset=(y/h)%2*64;ctx.strokeStyle=m===6?'#8d887e':'#aaa79c';ctx.lineWidth=m===4?2.6:3;ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(256,y);ctx.stroke();for(let x=-offset;x<256;x+=128){ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y+h);ctx.stroke();ctx.strokeStyle='#f1eee6';ctx.lineWidth=1;ctx.strokeRect(x+3,y+3,122,h-6);}}
      if(m===4){ctx.strokeStyle='#bbb6a5';ctx.lineWidth=.8;ctx.strokeRect(10,10,108,108);ctx.strokeRect(138,138,108,108);}
    }
    if(m===5||m===11){
      ctx.fillStyle='#d0b993';ctx.fillRect(0,0,256,256);
      for(let i=0;i<95;i++){ctx.strokeStyle=`rgba(50,26,12,${.04+noise(i,7)*.17})`;ctx.lineWidth=.5+noise(i,9)*2;ctx.beginPath();const x=noise(i,5)*256;ctx.moveTo(x,0);ctx.bezierCurveTo(x+Math.sin(i)*9,90,x-5,165,x+6,256);ctx.stroke();}
    }
    if(m===1||m===9){ctx.fillStyle='#dedfc6';ctx.fillRect(0,0,256,256);for(let i=0;i<800;i++){const x=noise(i,m)*256,y=noise(i,m+2)*256;ctx.strokeStyle=`rgba(70,87,30,${noise(i,m+7)*.2})`;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x+3,y-4);ctx.stroke();}}
    if(m===8){ctx.strokeStyle='#a6a294';ctx.lineWidth=3;ctx.strokeRect(9,9,238,238);ctx.lineWidth=1;for(let i=0;i<5;i++){ctx.beginPath();ctx.arc(128,128,20+i*17,0,Math.PI*2);ctx.stroke();}}
    if(m===12){ctx.strokeStyle='#c1b9aa';ctx.lineWidth=5;ctx.strokeRect(3,3,250,250);ctx.strokeStyle='#f7efdf';ctx.lineWidth=2;ctx.strokeRect(7,7,242,242);}
    if(m===13){for(let x=0;x<256;x+=64){const gradient=ctx.createLinearGradient(x,0,x+64,0);gradient.addColorStop(0,'#aaa596');gradient.addColorStop(.28,'#e8e1d1');gradient.addColorStop(.6,'#f4eddf');gradient.addColorStop(1,'#b5af9e');ctx.fillStyle=gradient;ctx.fillRect(x,0,64,256);ctx.strokeStyle='#9b9586';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(x,128);ctx.quadraticCurveTo(x+32,143,x+64,128);ctx.stroke();}}
    ctx.restore();
  }
  atlas=new THREE.CanvasTexture(canvas);atlas.colorSpace=THREE.SRGBColorSpace;atlas.anisotropy=8;
  return atlas;
}
export function woodTexture() {
  const canvas=document.createElement('canvas');canvas.width=128;canvas.height=512;const c=canvas.getContext('2d')!;
  c.fillStyle='#e8e0d5';c.fillRect(0,0,128,512);
  for(let i=0;i<160;i++){c.strokeStyle=`rgba(65,52,40,${.03+noise(i,1)*.09})`;c.lineWidth=.3+noise(i,2)*1.4;c.beginPath();const x=noise(i,3)*128;c.moveTo(x,0);c.bezierCurveTo(x+8,170,x-5,330,x+3,512);c.stroke();}
  const texture=new THREE.CanvasTexture(canvas);texture.colorSpace=THREE.SRGBColorSpace;texture.wrapS=texture.wrapT=THREE.RepeatWrapping;texture.anisotropy=8;return texture;
}
