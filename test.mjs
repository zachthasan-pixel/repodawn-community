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
    checked=false;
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
  const localStorage = {getItem(){return this.saved??null;},setItem(k,v){this.saved=v;}};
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
  assert.equal(tabs[1].textContent,"Saved 0");
  tabs[0].onclick();
  assert.equal(fields.cards.children.length,8);
});

async function dashboardHelpers() {
  const html = await readFile(new URL('./index.html', import.meta.url), 'utf8');
  const match = html.match(/\/\/ Pure helpers([\s\S]*?)\/\/ End helpers/);
  assert.ok(match, 'Expected dashboard helper section');
  return vm.runInNewContext(match[1] + '\n;({ validateWorkspace, refresh })');
}

test('workspace import validates links, unique identities and item state', async () => {
  const { validateWorkspace } = await dashboardHelpers();
  const project = { name: 'Books', q: 'epub' };
  const other = { name: 'Reading', q: 'reader' };
  const item = { p: project.name, id: 'example/tool', description: 'A reader', state: 1, note: 'Try next' };
  const valid = { projects: [project, other], items: [item, { ...item, p: other.name, state: 2 }] };
  assert.equal(validateWorkspace(JSON.parse(JSON.stringify(valid))), true);
  assert.equal(validateWorkspace({ projects: [project], items: [{ ...item, state: 0 }] }), true);
  for (const bad of [
    null, {}, { ...valid, items: null },
    { ...valid, projects: [...valid.projects, { name: 'books', q: 'validator' }] },
    { ...valid, items: [item, { ...item, state: 2 }] },
    ...[{ state: 3 }, { state: -1 }, { state: '1' }, { p: 'Missing' },
      { id: 'only-a-name' }, { id: 'https://example.org/tool' }, { id: 'a/b/c' }]
      .map(patch => ({ ...valid, items: [{ ...item, ...patch }] }))
  ]) assert.equal(validateWorkspace(bad), false, JSON.stringify(bad));
});

const dashboardTime = Date.parse('2026-05-20T12:00:00Z');
function dashboardRow(id, description = 'EPUB reader') {
  return {
    full_name: id, description, topics: [], language: 'JavaScript',
    created_at: '2026-04-11T09:00:00Z', pushed_at: '2026-05-19T09:00:00Z',
    stargazers_count: 18, license: { spdx_id: 'MIT' },
    private: false, fork: false, archived: false
  };
}

test('new matches are unique, ranked by keyword fit and capped at five', async () => {
  const { refresh } = await dashboardHelpers();
  const project = { name: 'Books', q: 'epub validator' };
  const existing = [];
  const first = dashboardRow('demo/reader', 'An EPUB reader');
  const best = dashboardRow('demo/check', 'EPUB validator for books');
  const rows = [first, best, { ...best }, ...Array.from({ length: 8 }, (_, i) =>
    dashboardRow('demo/reader' + i))];
  const fresh = refresh(existing, project, rows, dashboardTime);
  assert.equal(existing.length, 0);
  assert.equal(fresh.length, 5);
  assert.equal(fresh[0].id, best.full_name);
  assert.equal(new Set(fresh.map(row => row.id.toLowerCase())).size, fresh.length);
  for (const row of fresh) {
    assert.ok(Number.isFinite(row.score) && row.score >= 0 && row.score <= 100);
  }
});

test('refresh updates saved and hidden snapshots without losing notes or crossing projects', async () => {
  const { refresh } = await dashboardHelpers();
  const project = { name: 'Books', q: 'epub' };
  const existing = [
    { p: 'Books', id: 'demo/one', state: 1, description: 'Old', stars: 2, note: 'Keep this' },
    { p: 'Books', id: 'demo/two', state: 2, description: 'Old', stars: 1, note: 'Not suitable' },
    { p: 'Other', id: 'demo/one', state: 0, description: 'Separate project', stars: 6 }
  ];
  const other = { ...existing[2] };
  const rows = ['one', 'two', 'three', 'three'].map(name => dashboardRow('demo/' + name));
  const fresh = refresh(existing, project, rows, dashboardTime);
  assert.equal(existing.length, 3);
  assert.equal(fresh.length, 1);
  assert.equal(fresh[0].id, 'demo/three');
  assert.deepEqual(existing.map(row => row.state), [1, 2, 0]);
  assert.deepEqual(existing.slice(0, 2).map(row => row.note), ['Keep this', 'Not suitable']);
  for (const row of existing.slice(0, 2)) assert.equal(row.stars, 18);
  assert.deepEqual(existing[2], other);
  assert.equal(refresh([...existing, ...fresh], project, rows, dashboardTime).length, 0);
});

test('digest prioritizes evidence, handles missing fields and renders safe Markdown', async t=>{
  const {formatMarkdown} = await import('./digest.mjs');
  const dir = await mkdtemp(join(tmpdir(),'radar-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const now = Date.parse('2026-03-02');
  const rows = [
    null, {full_name:'owner/..'}, {full_name:'owner/empty',license:{spdx_id:'NOASSERTION'}},
    {full_name:'example/hot',stargazers_count:999999},
    {full_name:'sample/epub',topics:['validator'],pushed_at:'2026-02-27',description:'[link](url)\n<img>'},
    {full_name:'Sample/EPUB'}
  ];
  const mock = async ()=>Response.json({items:rows});
  const results = await digest('epub validator',dir,mock,now);
  assert.equal(results.length,3);
  assert.equal(results[0].repository,'sample/epub');
  assert.ok(results[0].reasons.some(s=>s.includes('validator')));
  assert.ok(results[0].score > results[1].score);
  assert.equal(results.find(r=>r.repository==='owner/empty').license,'Unknown');
  const report = formatMarkdown('epub validator',results,new Date(now).toISOString());
  assert.match(report,/^# RepoDawn Community · epub validator\n/);
  assert.match(report,/https:\/\/github.com\/sample\/epub/);
  assert.doesNotMatch(report,/<img>|\[link\]\(url\)|undefined/);
});

test('digest reports retry guidance and does not consume failed matches', async t=>{
  const dir = await mkdtemp(join(tmpdir(),'radar-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const limited = async ()=>new Response(null,{status:429,headers:{'Retry-After':'42'}});
  await assert.rejects(digest('epub',dir,limited),/42 seconds/);
  await assert.rejects(digest('epub',dir,async()=>Response.json({})),/Unexpected response/);
  const mock = async url=>url.startsWith('http://127.0.0.1:')
    ? new Response(null,{status:503}) : Response.json({items:[{full_name:'owner/tool'}]});
  await assert.rejects(digest('epub',dir,mock,Date.now(),'demo'),/503/);
  assert.equal((await digest('epub',dir,mock)).length,1);
});

test('backup restore is validated and a stale tab cannot overwrite another tab', async()=>{
  const html=await readFile(new URL('./index.html', import.meta.url),'utf8');
  assert.ok(html.includes('<title>RepoDawn Community</title>'));
  const code=html.split('<script>')[1].split('</script>')[0];
  const downloads=[];
  const storage={data:null,
    getItem(k){assert.equal(k,'repo-radar-community-v1');return this.data;},
    setItem(k,v){assert.equal(k,'repo-radar-community-v1');this.data=v;}
  };
  const start=()=>{
    class El {
      value=''; selectedIndex=0; children=[];
      append(...children){this.children.push(...children);}
      replaceChildren(...children){this.children=children;}
      setAttribute(){} close(){} showModal(){}
    }
    const fields={}, tabs=[new El(),new El(),new El()];
    const document={getElementById:id=>fields[id]??=new El(),createElement:()=>new El(),
      querySelectorAll:sel=>sel==='nav button'?tabs:[]};
    vm.runInNewContext(code+'\ndownload=capture;',{
      document,localStorage:storage,Option:El,confirm:()=>true,
      capture:(name,body)=>downloads.push({name,body})
    });
    return fields;
  };
  const current=start(), stale=start();
  const payload={format:'repo-radar-v1',workspace:{
    projects:[{name:'Books',q:'epub'}],items:[{id:'example/app',p:'Books',description:'test',state:1,note:'trial'}]
  }};
  const load=async value=>current.import.onchange({target:{files:[{size:200,text:async()=>JSON.stringify(value)}]}});
  await load(payload);
  assert.equal(JSON.parse(storage.data).items[0].note,'trial');
  current.backup.onclick();
  current.export.onclick();
  assert.match(downloads[0].name,/^repodawn-community-\d+\.json$/);
  assert.deepEqual(JSON.parse(downloads[0].body),payload);
  assert.equal(downloads[1].name,'repodawn-community.csv');
  const original=storage.data;
  await load({...payload,workspace:{projects:[],items:payload.workspace.items}});
  assert.match(current.restoreStatus.textContent,/Invalid/);
  stale.cards.children[0].children.at(-1).children[1].onclick();
  assert.match(stale.warning.textContent,/newer workspace/);
  assert.equal(storage.data,original);
});
