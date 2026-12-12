import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtemp, rm, readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import vm from 'node:vm';
import {digest} from './digest.mjs';

const items = Array.from({length:9},(_,i)=>({
  full_name:'example/tool'+i,description:'Example project',stargazers_count:9,
  pushed_at:'2026-02-02', created_at:'2026-01-01'
}));
const sample = [{...items[0],private:true,full_name:'other/private'},
  {...items[0],fork:true,full_name:'other/fork'},
  {...items[1],archived:true,full_name:'other/archive'},items[0],...items];

test('digest saves five unique public matches and resumes after failures', async t=>{
  const dir = await mkdtemp(join(tmpdir(),'radar-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const mock = async url=>url.startsWith('http://127.0.0.1:')
    ? Response.json({response:'Check supported formats.'}) : Response.json({items:sample});
  const results = await digest('epub',dir,mock);
  assert.deepEqual(results.map(x=>x.repository),items.slice(0,5).map(x=>x.full_name));
  await assert.rejects(digest('epub',dir,async()=>new Response(null,{status:429})),/429/);
  const more = await digest('epub',dir,mock,Date.now(),'demo');
  assert.equal(more.length,4);
  assert.equal(more[0].assessment,'Check supported formats.');
  assert.equal((await digest('epub',dir,mock)).length,0);
  assert.equal((await digest('other',dir,mock)).length,5);
});

test('dashboard scans, saves, restores and handles GitHub limits', async()=>{
  const html = await readFile(new URL('./index.html',import.meta.url),'utf8');
  const code = html.split('<script>')[1].split('</script>')[0];
  class Element {
    value=''; children=[]; selectedIndex=0;
    append(...nodes){this.children.push(...nodes);}
    replaceChildren(...nodes){this.children=nodes;}
    setAttribute(){}
  }
  const fields = {}, tabs = Array.from({length:4},()=>new Element());
  const document = {
    getElementById:id=>fields[id]??=new Element(),
    createElement:()=>new Element(), querySelectorAll:()=>tabs
  };
  const localStorage = {getItem(){return this.saved;},setItem(k,v){this.saved=v;}};
  const run = fetch=>vm.runInNewContext(code,{document,Option:Element,localStorage,fetch,URLSearchParams,AbortSignal});
  run(async()=>Response.json({items:sample}));
  document.getElementById('age').value='90';
  fields.project.selectedIndex=1;
  await fields.scan.onclick();
  assert.equal(fields.cards.children.length,6);
  fields.cards.children[0].children.at(-1).children[1].onclick();
  run(async()=>new Response(null,{status:403}));
  tabs[1].onclick();
  assert.equal(fields.cards.children.length,1);
  fields.cards.children[0].children.at(-1).children[1].onclick();
  await fields.scan.onclick();
  assert.match(fields.status.textContent,/limited/);
  assert.equal(fields.cards.children.length,8);
});
