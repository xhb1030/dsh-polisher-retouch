/**
 * Prompt Polisher — one-click local prompt restructuring.
 *
 * Registers a compact button into the composer tool row ('conversation.input.left').
 * Click reads the current draft, restructures it into a clear prompt template
 * (task / context / requirements / output) with pure local heuristics — zero
 * model calls, zero token cost — then writes it back via inputActions.setDraft.
 * Nothing is ever sent automatically. Clicking again within the flash window
 * restores the original draft.
 */
window.__ModuleLoader__.load({
  id: 'dsh-polisher-retouch',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const useEffect = React.useEffect
    const useRef = React.useRef
    const useState = React.useState
    const NS = 'dsh-polisher-retouch'

    const DICTS = {
      zh: {
        polish: '润色',
        undo: '撤销',
        tipIdle: '一键整理为结构化提示词（本地处理，零 token 消耗）',
        tipEmpty: '先输入内容，再点击润色',
        tipBusy: '正在发送中，稍后再试',
        tipDone: '已整理完成并回填，点击可撤销',
        tipStructured: '已是结构化文本，无需整理',
        tipClear: '内容已足够简洁清晰',
        tipError: '处理失败，请重试',
      },
      en: {
        polish: 'Polish',
        undo: 'Undo',
        tipIdle: 'Restructure the draft into a clear prompt template (local, zero token cost)',
        tipEmpty: 'Type something first',
        tipBusy: 'Sending in progress, try again later',
        tipDone: 'Polished into the editor; click again to undo',
        tipStructured: 'Already structured, nothing to do',
        tipClear: 'Already short and clear',
        tipError: 'Failed, please retry',
      },
    }

    // ------------------------------------------------------------------
    // Polish engine (pure, deterministic, no model call)
    // ------------------------------------------------------------------

    const CJK_RE = /[぀-ヿ㐀-䶿一-鿿豈-﫿]/
    const STRUCTURED_RE = /^【.+】/m

    const FILLER_PREFIX = {
      zh: /^(?:你好[呀啊!！,，.。]?\s*)?(?:在吗|在么)?\s*(?:请问一下|请问|麻烦你?|拜托|劳烦|帮我一下|帮忙一下|帮我|帮忙|我想请你|我想让你|我想要你|我想|我要|我希望|能不能|可不可以|能否|可以帮我|请你?|希望你)*/,
      en: /^(?:(?:hi|hello|hey)\b[,!.]?\s*)?(?:(?:please\s+)?(?:can|could|would|will)\s+you\s+(?:please\s+)?|please\s+|i\s+(?:want|would like)\s+you\s+to\s+)*/i,
    }

    const REQ_RE = {
      zh: /^(?:要求|注意|约束|限制|规则)[:：]?|必须|需要|应当|应该|不要|不能|请勿|避免|只用|只能|至少|最多|不少于|不超过|语气|风格|口吻/,
      en: /\b(?:must|should|needs? to|requir\w+|avoid|don'?t|do not|only|at least|at most|no more than|make sure|tone|style)\b/i,
    }
    const FORMAT_RE = {
      zh: /输出|格式|返回|以.{0,6}形式|markdown|json|表格|列表|代码块|分点|字数|篇幅/,
      en: /\b(?:format|output|respond|returns?|markdown|json|table|bullets?|word count|length)\b/i,
    }
    const CONTEXT_RE = {
      zh: /我是|我在|我用|我的|环境|版本|系统|目前|现在|背景|基于|现有|之前|已经|数据|材料|资料|如下|内容是/,
      en: /\b(?:i am|i'?m|i use|using|my |environment|version|currently|existing|context|background|already|data|material|following|content is)\b/i,
    }

    const TYPE_RULES = [
      { type: 'translate', zh: /翻译|译成|译为|中译英|英译中/, en: /\btranslat\w*\b/i },
      { type: 'code', zh: /代码|函数|脚本|报错|调试|编译|程序|接口|网页|爬虫|正则|算法|sql|bug/i, en: /\b(?:code|function|script|bug|errors?|debug|compile|program|api|regex|sql|algorithm|exception)\b/i },
      { type: 'write', zh: /写一篇|写作|文案|文章|作文|邮件|演讲稿|稿子|小红书|公众号|周报/, en: /\b(?:write|writing|essay|article|email|letter|report|speech|blog|post)\b/i },
      { type: 'analyze', zh: /分析|总结|概括|归纳|解读|评估|对比|比较|复盘/, en: /\b(?:analy\w+|summar\w+|evaluat\w+|assess|compare|review|critique)\b/i },
      { type: 'explain', zh: /什么是|为什么|为何|怎么|如何|解释|原理|区别/, en: /\b(?:what is|what are|why|how (?:to|do|does)|explain|difference)\b/i },
    ]

    const LABELS = {
      zh: {
        generic: { goal: '任务', context: '背景', req: '要求', format: '输出格式' },
        code: { goal: '任务', context: '环境与上下文', req: '要求', format: '输出' },
        translate: { goal: '翻译任务', context: '原文与背景', req: '要求', format: '输出' },
        write: { goal: '写作任务', context: '主题与素材', req: '要求', format: '输出' },
        analyze: { goal: '分析任务', context: '分析材料', req: '要求', format: '输出' },
        explain: { goal: '问题', context: '背景', req: '回答要求', format: '回答形式' },
      },
      en: {
        generic: { goal: 'Task', context: 'Context', req: 'Requirements', format: 'Output format' },
        code: { goal: 'Task', context: 'Environment & context', req: 'Requirements', format: 'Output' },
        translate: { goal: 'Translation task', context: 'Source text & context', req: 'Requirements', format: 'Output' },
        write: { goal: 'Writing task', context: 'Topic & material', req: 'Requirements', format: 'Output' },
        analyze: { goal: 'Analysis task', context: 'Material', req: 'Requirements', format: 'Output' },
        explain: { goal: 'Question', context: 'Context', req: 'Answer requirements', format: 'Answer format' },
      },
    }

    function detectLang(text) {
      return CJK_RE.test(text) ? 'zh' : 'en'
    }

    function detectType(text, lang) {
      for (const rule of TYPE_RULES) {
        if (rule[lang].test(text)) return rule.type
      }
      return 'generic'
    }

    function splitSentences(text) {
      // Split into clauses: after hard sentence ends AND after commas, because
      // drafts are often one long line whose clauses carry different roles.
      const out = []
      for (const line of text.split(/\n+/)) {
        const trimmed = line.trim()
        if (!trimmed) continue
        for (const part of trimmed.split(/(?<=[。！？；!?;])|(?<=[，,])/)) {
          const s = part.trim()
          if (s) out.push(s)
        }
      }
      return out
    }

    function stripFiller(sentence, lang) {
      let s = sentence
      let prev = ''
      while (prev !== s) {
        prev = s
        s = s.replace(FILLER_PREFIX[lang], '')
      }
      // Clauses carry their trailing delimiter; drop it (a pure-filler clause
      // such as "你好，" becomes empty and is skipped by the caller).
      s = s.replace(/[。.!！?？,，;；]+$/, '').trim()
      return s
    }

    const FORMAT_PREFIX = {
      zh: /^(?:输出|返回|用|以)[:：，,]?\s*/,
      en: /^(?:output|returns?|respond(?: with)?|in|use)\s+/i,
    }

    /**
     * @returns {{ ok: true, text: string } | { ok: false, reason: string }}
     */
    function polishDraft(draft) {
      const text = draft.trim()
      if (STRUCTURED_RE.test(text)) return { ok: false, reason: 'tipStructured' }

      const lang = detectLang(text)
      const sentences = splitSentences(text)
      if (sentences.length === 0) return { ok: false, reason: 'tipEmpty' }

      const goal = []
      const context = []
      const reqs = []
      const formats = []

      sentences.forEach(function (sentence, index) {
        const cleaned = stripFiller(sentence, lang)
        if (!cleaned) return
        if (REQ_RE[lang].test(sentence)) {
          const item = cleaned.replace(/^(?:要求|注意|约束|限制|规则)[:：，,]?\s*/, '')
          reqs.push(item || cleaned)
        } else if (FORMAT_RE[lang].test(sentence)) {
          formats.push(cleaned.replace(FORMAT_PREFIX[lang], '') || cleaned)
        } else if (CONTEXT_RE[lang].test(sentence) && index !== 0) {
          context.push(cleaned)
        } else {
          goal.push(cleaned)
        }
      })

      if (goal.length === 0 && context.length > 0) goal.push(context.shift())
      if (goal.length === 0) return { ok: false, reason: 'tipClear' }

      const singleCleanLine =
        sentences.length === 1 && reqs.length === 0 && formats.length === 0 &&
        context.length === 0 && goal[0] === text.replace(/[。.!！]+$/, '').trim()
      if (singleCleanLine) return { ok: false, reason: 'tipClear' }

      const type = detectType(text, lang)
      const label = LABELS[lang][type]
      const bracket = lang === 'zh'
        ? function (k) { return '【' + k + '】' }
        : function (k) { return '[' + k + ']' }

      const sections = []
      sections.push(bracket(label.goal) + (lang === 'zh' ? '' : ' ') + goal.join(lang === 'zh' ? '；' : '; '))
      if (context.length > 0) {
        sections.push(bracket(label.context) + (lang === 'zh' ? '' : ' ') + context.join(lang === 'zh' ? '；' : '; '))
      }
      if (reqs.length > 0) {
        sections.push(bracket(label.req) + '\n' + reqs.map(function (r) { return '- ' + r }).join('\n'))
      }
      if (formats.length > 0) {
        sections.push(bracket(label.format) + (lang === 'zh' ? '' : ' ') + formats.join(lang === 'zh' ? '；' : '; '))
      }
      return { ok: true, text: sections.join('\n') }
    }

    // ------------------------------------------------------------------
    // Styles (theme tokens only; cleanup on dispose)
    // ------------------------------------------------------------------

    const STYLE_TEXT = [
      '.dsh-prompt-polisher-btn{display:inline-flex;align-items:center;gap:5px;flex:none;height:28px;padding:0 10px;border:none;border-radius:999px;background:var(--dsw-specific-selector);color:var(--dsw-alias-label-secondary);font-family:var(--dsw-font-family);font-size:calc(var(--dsh-content-font-size, 14px) + var(--dsh-content-font-delta-secondary, 0px));line-height:1;cursor:pointer;transition:background .15s ease,color .15s ease}',
      '.dsh-prompt-polisher-btn:hover:not(:disabled){background:var(--dsw-alias-interactive-bg-hover);color:var(--dsw-alias-label-primary)}',
      '.dsh-prompt-polisher-btn:disabled{opacity:.45;cursor:default}',
      '.dsh-prompt-polisher-btn[data-mode="done"]{background:var(--dsw-alias-button-info-fill);color:var(--dsw-alias-label-on-color)}',
      '.dsh-prompt-polisher-btn[data-mode="done"]:hover:not(:disabled){background:var(--dsw-alias-button-info-hover);color:var(--dsw-alias-label-on-color)}',
      '.dsh-prompt-polisher-btn svg{display:block;flex:none}',
    ].join('\n')

    function SparkleIcon() {
      return h('svg', { viewBox: '0 0 16 16', width: 13, height: 13, 'aria-hidden': true },
        h('path', {
          d: 'M8 1.6l1.32 3.55 3.55 1.32-3.55 1.32L8 11.34l-1.32-2.87-3.55-1.32 3.55-1.32L8 1.6zM12.6 9.9l.62 1.68 1.68.62-1.68.62-.62 1.68-.62-1.68-1.68-.62 1.68-.62.62-1.68z',
          fill: 'currentColor',
        }))
    }

    // ------------------------------------------------------------------
    // Plugin
    // ------------------------------------------------------------------

    return {
      inject: ['slots', 'locale'],
      apply(ctx) {
        ctx.effect(function () {
          return ctx.locale.register(NS, DICTS)
        }, 'prompt-polisher: dictionaries')

        ctx.effect(function () {
          const style = document.createElement('style')
          style.setAttribute('data-prompt-polisher', '')
          style.textContent = STYLE_TEXT
          document.head.appendChild(style)
          return function () { style.remove() }
        }, 'prompt-polisher: styles')

        const t = ctx.locale.bind(NS)

        function PolishButton(props) {
          const useInput = props && props.useInput
          const inputActions = props && props.inputActions
          const draft = useInput ? useInput(function (s) { return s.draft }) : ''
          const phase = useInput ? useInput(function (s) { return s.phase }) : 'plain'
          const modeState = useState('idle')
          const mode = modeState[0]
          const setMode = modeState[1]
          const noteState = useState('')
          const note = noteState[0]
          const setNote = noteState[1]
          const backupRef = useRef('')
          const timerRef = useRef(0)

          useEffect(function () {
            return function () { clearTimeout(timerRef.current) }
          }, [])

          function flash(nextMode, noteKey, ms) {
            clearTimeout(timerRef.current)
            setMode(nextMode)
            setNote(noteKey || '')
            timerRef.current = setTimeout(function () {
              setMode('idle')
              setNote('')
            }, ms)
          }

          function onClick() {
            if (!inputActions) return
            try {
              if (mode === 'done') {
                inputActions.setDraft(backupRef.current)
                clearTimeout(timerRef.current)
                setMode('idle')
                setNote('')
                return
              }
              const current = typeof draft === 'string' ? draft : ''
              if (!current.trim()) {
                flash('note', 'tipEmpty', 1800)
                return
              }
              const result = polishDraft(current)
              if (!result.ok) {
                flash('note', result.reason, 1800)
                return
              }
              backupRef.current = current
              inputActions.setDraft(result.text)
              flash('done', '', 6000)
            } catch (e) {
              flash('note', 'tipError', 1800)
            }
          }

          const busy = phase !== 'plain'
          const label = mode === 'done' ? t('undo') : mode === 'note' ? t(note) : t('polish')
          const tip = mode === 'done' ? t('tipDone') : busy ? t('tipBusy') : !(typeof draft === 'string' && draft.trim()) ? t('tipEmpty') : t('tipIdle')

          return h('button', {
            type: 'button',
            className: 'dsh-prompt-polisher-btn',
            'data-mode': mode,
            disabled: busy && mode !== 'done',
            title: tip,
            'aria-label': t('polish'),
            onMouseDown: function (e) { e.preventDefault() },
            onClick: onClick,
          }, h(SparkleIcon), h('span', null, label))
        }

        ctx.slots.inject('conversation.input.left', function () {
          return ctx.slots.register({
            name: 'conversation.input.left',
            id: 'dsh-polisher-retouch',
            order: 100,
            locale: NS,
          }, PolishButton)
        })
      },
    }
  },
})
