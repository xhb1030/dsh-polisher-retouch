// Smoke test: evaluate the REAL polish engine shipped in client.js.
import { readFileSync } from 'node:fs'

const src = readFileSync(new URL('./client.js', import.meta.url), 'utf8')
const start = src.indexOf('const CJK_RE')
const end = src.indexOf('// ------------------------------------------------------------------\n    // Styles')
if (start < 0 || end < 0) throw new Error('engine section markers not found')
const section = src.slice(start, end) + '\nmodule.exports = { polishDraft }\n'
const mod = { exports: {} }
new Function('module', 'exports', section)(mod, mod.exports)
const { polishDraft } = mod.exports

let fail = 0
function check(name, input, expectOk, mustInclude = [], mustNotInclude = []) {
  const r = polishDraft(input)
  const okPass = r.ok === expectOk
  const incPass = !expectOk || (r.ok && mustInclude.every((s) => r.text.includes(s)))
  const excPass = !expectOk || (r.ok && mustNotInclude.every((s) => !r.text.includes(s)))
  const pass = okPass && incPass && excPass
  if (!pass) fail += 1
  console.log((pass ? 'PASS' : 'FAIL') + '  ' + name)
  if (!pass) console.log('  input : ' + JSON.stringify(input) + '\n  result: ' + JSON.stringify(r))
  else if (r.ok) console.log('  → ' + r.text.replace(/\n/g, ' ⏎ '))
}

check('zh messy one-liner', '你好，帮我写个python脚本批量重命名文件，我用的是win11，要求保留扩展名，不要覆盖同名文件，输出完整代码', true,
  ['【任务】写个python脚本批量重命名文件', '【环境与上下文】我用的是win11', '- 保留扩展名', '- 不要覆盖同名文件', '【输出】完整代码'],
  ['你好', '帮我', '要求保留'])
check('en messy one-liner', 'hi can you please write a python script to rename files, i\'m on windows 11, don\'t overwrite existing files, output complete code', true,
  ['[Task] write a python script to rename files', "[Environment & context] i'm on windows 11", "- don't overwrite existing files", '[Output] complete code'],
  ['hi ', 'can you'])
check('already structured', '【任务】写个脚本', false)
check('short clear question untouched', '今天天气怎么样', false)
check('empty', '   ', false)
check('filler strip only', '帮我查一下明天北京天气', true, ['【任务】查一下明天北京天气'], ['帮我'])
check('translate type', '帮我把这段话翻译成英文，语气要正式一点：我们很高兴通知您', true, ['【翻译任务】'])
check('no invented sections', '解释一下量子纠缠', false) // single clear sentence → tipClear, no churn (design)
check('multi-line', '帮我分析这段销售数据\n数据是2024年全年的\n要求按季度对比\n用表格输出', true,
  ['【分析任务】分析这段销售数据', '【分析材料】数据是2024年全年的', '- 按季度对比', '【输出】表格输出'])

console.log(fail === 0 ? '\nALL PASS' : '\n' + fail + ' FAILED')
process.exit(fail === 0 ? 0 : 1)
