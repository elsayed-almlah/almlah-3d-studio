// شجرة المكونات: تحديد، إخفاء، تجميع، فك تجميع، حذف، إعادة تسمية
import * as T from 'three';
export function initTree({$,scene,getModel,say,onStruct}){
 const ul=$('#tree'),sel=new Set();let help=null;
 const kids=o=>o.isLOD?[o.levels[0].object]:o.children;
 const list=(o,d,out)=>{if(o.isLOD)return list(o.levels[0].object,d,out);out.push([o,d]);kids(o).forEach(c=>list(c,d+1,out));return out};
 const twins=o=>{const r=[o];if(o.name){const m=getModel();m&&m.traverse(n=>{if(n!==o&&n.name===o.name&&n.type===o.type)r.push(n)})}return r};
 const hl=()=>{if(help){scene.remove(help);help=null}const a=[...sel];if(a.length===1&&a[0].isObject3D){help=new T.BoxHelper(a[0],0xd4af37);scene.add(help)}};
 function render(){ul.textContent='';const m=getModel();if(!m)return;const rows=list(m,0,[]);
  rows.slice(0,300).forEach(([o,d])=>{const li=document.createElement('li');li.style.paddingInlineStart=d*10+'px';li.className=(sel.has(o)?'on ':'')+(o.visible?'':'off');
   li.textContent=(o.isMesh?'▫ ':o.isGroup||o.children.length?'▸ ':'· ')+(o.name||o.type);li.onclick=()=>{sel.has(o)?sel.delete(o):sel.add(o);hl();render()};ul.append(li)});
  if(rows.length>300){const li=document.createElement('li');li.textContent='… و'+(rows.length-300)+' عنصرًا إضافيًا';ul.append(li)}}
 const S=()=>[...sel];
 const mark=()=>{const m=getModel();m&&m.userData.asset&&(m.userData.asset.edited=1)};
 $('#tvis').onclick=()=>{mark();S().forEach(o=>{const v=!o.visible;twins(o).forEach(n=>n.visible=v)});render()};
 $('#tgrp').onclick=()=>{const a=S();if(a.length<2)return say('حدّد عنصرين أو أكثر للتجميع',1);onStruct();const g=new T.Group();g.name='مجموعة';a[0].parent.add(g);a.forEach(o=>g.attach(o));sel.clear();sel.add(g);hl();render();say('تم التجميع')};
 $('#tung').onclick=()=>{const a=S().filter(o=>!o.isMesh&&o.children.length);if(!a.length)return say('حدّد مجموعة لفكّها',1);onStruct();a.forEach(g=>{[...g.children].forEach(c=>g.parent.attach(c));g.removeFromParent()});sel.clear();hl();render();say('تم فك التجميع')};
 $('#tdel').onclick=()=>{const a=S();if(!a.length)return say('حدّد عنصرًا',1);if(a.some(o=>o===getModel()))return say('لا يمكن حذف الجذر',1);onStruct();a.forEach(o=>o.removeFromParent());sel.clear();hl();render()};
 $('#tren').onclick=()=>{const a=S();if(a.length!==1)return say('حدّد عنصرًا واحدًا',1);mark();const n=prompt('الاسم الجديد',a[0].name);if(n)a[0].name=n;render()};
 return{render,clear(){sel.clear();hl()},update(){help&&help.update()},selectedNodes:()=>S().flatMap(twins)}}
