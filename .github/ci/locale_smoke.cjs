const fs = require('node:fs');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const {code, keys} = JSON.parse(fs.readFileSync(0, 'utf8'));
const LANGS = ['ja','en','es','pt-BR','zh-Hans','fr','de','ko','ru','it','zh-Hant','id','tr','vi','th'];
function mount({langs = [], lang, saved, query = '', unavailable = false} = {}) {
  const options = [], writes = [], urls = [];
  const select = {value:'', add(o) { options.push(o); }};
  const elements = keys.map(key => ({dataset:{i18n:key}, textContent:''}));
  const window = {};
  const document = {documentElement:{}, getElementById(id) { assert.equal(id,'language-select'); return select; },
    querySelectorAll(selector) { return selector === '[data-i18n]' ? elements : []; }};
  const context = {window, document, Intl, URL, URLSearchParams, Option: function(text,value){ Object.assign(this,{text,value}); },
    navigator:{language:lang,languages:langs},
    location:{search:query, href:'https://fixture.invalid/junglegym/?preserve=yes'+(query?'&'+query.slice(1):'')},
    history:{replaceState(_data,_unused,url){urls.push(url)}},
    localStorage:{getItem(){if(unavailable)throw new Error('blocked storage');return saved},
      setItem(k,v){if(unavailable)throw new Error('blocked storage');writes.push([k,v]);}}
  };
  vm.runInNewContext(code, context, {filename:'release-tar:assets/js/language.js', timeout:1500});
  return {select, options, document, language:window.JungleLanguage, writes, urls, elements};
}
const cases = [
  [{langs:['fr-CA']},'fr'], [{langs:['zh-Hant-CN']},'zh-Hant'], [{langs:['zh-Hans-TW']},'zh-Hans'],
  [{langs:['zh-HK']},'zh-Hant'], [{langs:['pt-PT']},'pt-BR'], [{langs:['bad tag','vi-VN']},'vi'],
  [{langs:['fi-FI'],lang:'de-CH'},'de'], [{langs:['fi-FI']},'ja'],
  [{langs:['fr-CA'],saved:'ko'},'ko'], [{langs:['fr-CA'],saved:'ko',query:'?lang=es'},'es'],
  [{langs:['fr-CA'],saved:'ko',query:'?lang=xx'},'ko'], [{langs:['fr-CA'],unavailable:true},'fr'],
];
for(const [params, expected] of cases) {
 const game = mount(params);
 assert.equal(game.language.current, expected);
 assert.equal(game.document.documentElement.lang, expected);
 assert.equal(game.select.value, expected);
}
const session=mount({langs:['fr-CA']});
assert.deepEqual(session.options.map(o=>o.value),LANGS);
assert.ok(keys.includes('start') && keys.includes('ranking'));
for(const id of LANGS){
 session.language.set(id);
 assert.equal(session.document.documentElement.lang,id);
 assert.equal(session.select.value,id);
 for(const el of session.elements) {
   assert.ok(el.textContent.length>0 && el.textContent!==el.dataset.i18n, id + ':' + el.dataset.i18n);
 }
}
try { session.language.set('__bad__'); } catch(e) { assert.fail(e.message); }
assert.equal(session.language.current, 'th');
assert.ok(session.writes.every(([k])=>k==='jungle_gym_tag_language'));
assert.ok(session.urls.every(u=>u.searchParams.get('preserve')==='yes'));
console.log('12 locale-resolution cases, 15 choices, rendered HTML strings and language-only storage verified against staged asset in VM');
