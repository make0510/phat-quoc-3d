import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { libraryDialog } from '../client/build-library.js';
import { PROJECTS } from '../shared/architecture.js';
import { TOOLS } from '../shared/tools.js';

test('every selectable project and tool has an original packaged preview',async()=>{
  const html=libraryDialog();
  for(const p of PROJECTS)assert.equal(html.split(`data-project="${p.id}"`).length,2);
  for(const tool of TOOLS)assert.equal(html.split(`data-tool="${tool.id}"`).length,2);
  const files=new Set([...html.matchAll(/src="(\/catalog\/[a-z-]+\.(?:jpg|svg))"/g)].map(m=>m[1]));
  assert.equal(files.size,PROJECTS.length+TOOLS.length+4);
  for(const path of files){
    const image=await readFile(new URL('../client/public'+path,import.meta.url));
    if(path.endsWith('.svg')){
      assert.match(image.toString(),/^<svg\s/,path);
      assert.doesNotMatch(image.toString(),/<(?:image|script)\b|href=/i,path);
    }else{
      assert.equal(image.readUInt16BE(0),0xffd8,path);
      assert.equal(image.readUInt16BE(image.length-2),0xffd9,path);
    }
  }
});
