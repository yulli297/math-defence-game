import os
t=open('dev/src/template.html',encoding='utf8').read()
mods=['_common']+sorted(f[:-3] for f in os.listdir('dev/src/units') if f.startswith('g6'))
units='''// ================= 수학 카드 대전 단원 문제 (class_game_hub/card/game/units 그대로) =================
const __mods = {};
function __def(name, fn) { __mods[name] = { fn, exports: null }; }
function __req(name) {
  name = name.replace(/^\\.\\//, '').replace(/\\.js$/, '');
  const m = __mods[name];
  if (!m.exports) { const module = { exports: {} }; m.exports = module.exports; m.fn(module, module.exports, __req); m.exports = module.exports; }
  return m.exports;
}
'''
for m in mods:
    units+=f"__def('{m}', function (module, exports, require) {{\n"+open(f'dev/src/units/{m}.js',encoding='utf8').read()+"\n});\n"
t=t.replace('/*UNITS*/',units)
for k,f in [('QUESTIONS','questions.js'),('HINTS','hints.js'),('SIM','sim.js'),('UI','ui.js')]:
    t=t.replace(f'/*{k}*/',open('dev/src/'+f,encoding='utf8').read())
open('index.html','w',encoding='utf8').write(t)
