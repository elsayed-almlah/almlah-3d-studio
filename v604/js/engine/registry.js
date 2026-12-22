// سجل المحركات + بناء LOD تلقائي (3 مستويات من نفس المحرك) + قياسات بالمتر
import * as T from 'three';
import {tree,rock,terrain,water} from './nature.js';
import {vehicle} from './vehicle.js';
import {house,building,interior} from './arch.js';
import {road,bridge} from './infra.js';
import {furniture} from './furniture.js';
import {city,world} from './city.js';
export const engines=new Map();
export const register=e=>engines.set(e.id,e);
[['nature.tree',tree],['nature.rock',rock],['nature.terrain',terrain],['nature.water',water],['vehicle',vehicle],['arch.house',house],['arch.building',building],['arch.interior',interior],['infra.road',road],['infra.bridge',bridge],['furn',furniture]].forEach(([id,build])=>register({id,lod:true,build}));
register({id:'city.city',lod:false,build:city});register({id:'city.world',lod:false,build:world});
export function makeAsset(id,params={}){const e=engines.get(id);if(!e)throw new Error('محرك غير معروف: '+id);
 const root=new T.Group();root.userData.asset={engine:id,params,units:'m'};const l0=e.build(params,1);if(!e.lod){root.add(l0);return root}
 const size=new T.Box3().setFromObject(l0).getSize(new T.Vector3()).length()||10,lod=new T.LOD();lod.name='LOD';
 lod.addLevel(l0,0);lod.addLevel(e.build(params,.5),size*3);lod.addLevel(e.build(params,.25),size*8);root.add(lod);return root}
