import assert from 'node:assert/strict';
import { test } from 'node:test';
import { visitorWorld } from '../shared/areas.js';
import { ORIGINAL_CAMPUS } from '../shared/publication.js';
import { PROJECTS, projectArrival } from '../shared/architecture.js';
import { CAMPUS_ARRIVAL } from '../shared/campus.js';
import { collides, idleInput, stepBody, TICK } from '../shared/physics.js';
import { PLAY_RIDES, playRideBuilt } from '../shared/play-rides.js';
import { SANCTUARY_ARRIVAL } from '../shared/protocol.js';
import { createWorld, key, Material } from '../shared/world.js';

test('the public campus has finished structures, all rides and open entrances on an empty save',()=>{
  const template=createWorld(),campus=visitorWorld(template);
  for(const [cell,material] of template.blueprint){
    assert.equal(campus.get(cell),ORIGINAL_CAMPUS.has(template.owners.get(cell)!)?material:undefined,cell);
    assert.equal(template.base.has(cell),false,'construction must remain unsaved at '+cell);
  }
  for(const material of campus.values())assert.notEqual(material,Material.Scaffold);
  for(const ride of PLAY_RIDES)assert(playRideBuilt(ride,campus),ride.id);
  for(const spot of [CAMPUS_ARRIVAL,SANCTUARY_ARRIVAL,...PROJECTS.map(p=>projectArrival(p.id))]){
    assert(!collides(spot,campus));
    assert(collides({...spot,y:spot.y-.08},campus));
  }
});

test('public visitors can climb the permanent interior bell staircase from the lawn and the work inspection ports are covered',()=>{
  const campus=visitorWorld(createWorld());
  for(const [x,y,z] of [[-32,9,-15],[-32,9,-16],[-33,9,-16],[-33,17,-16]])assert.equal(campus.get(key(x,y,z)),Material.Wood);
  const body={x:-38.5,y:1.002,z:-1.5,vy:0,grounded:false};
  for(let stair=0;stair<10;stair++){
    const z=-2.5-stair;
    for(let tick=0;tick<60;tick++){
      const dz=body.z-z;
      const forward=Math.max(-1,Math.min(1,dz/(TICK*4.6)));
      stepBody(body,{...idleInput(),forward,jump:Math.abs(dz)>.09},campus,TICK);
    }
    assert(Math.abs(body.z-z)<.03);
    assert(body.grounded);
  }
  assert(Math.abs(body.y-10)<.07);
});
