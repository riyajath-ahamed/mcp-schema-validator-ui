import { useState, useCallback, useRef } from 'react'
import './App.css'

interface Scenario {
  label: string
  icon: string
  schema: JSX.Element
  call: JSX.Element
  result: 'ok' | 'err' | 'warn'
  message: JSX.Element
}

const scenarios: Scenario[] = [
  {
    label: 'valid input',
    icon: '✓',
    schema: (
      <>
        <span className="kw">const</span> registry = createRegistry(){'\n'}
        {'  '}.register(<span className="str">"search"</span>, {'{'}{'\n'}
        {'    '}input: z.object({'{'}{'\n'}
        {'      '}query: z.string().<span className="fn">min</span>(<span className="num">1</span>),{'\n'}
        {'      '}limit: z.number().<span className="fn">int</span>(){'\n'}
        {'               '}.<span className="fn">min</span>(<span className="num">1</span>).<span className="fn">max</span>(<span className="num">100</span>),{'\n'}
        {'    '}{'}'} ),{'\n'}
        {'  '}{'}'} ){'\n'}
        {'  '}.build();
      </>
    ),
    call: (
      <>
        <span className="cm">{'// ✓ incoming call from LLM'}</span>{'\n'}
        {'{'}{'\n'}
        {'  '}name: <span className="str">"search"</span>,{'\n'}
        {'  '}arguments: {'{'}{'\n'}
        {'    '}query: <span className="str">"mcp validation"</span>,{'\n'}
        {'    '}limit: <span className="num">10</span>,{'\n'}
        {'  '}{'}'}{'\n'}
        {'}'}
      </>
    ),
    result: 'ok',
    message: (
      <>
        <span className="result-ok">{'✓'} Validation passed</span>{'\n\n'}
        {'  tool:    search\n'}
        {'  phase:   input\n'}
        {'  result:  valid → handler invoked\n'}
        {'  mode:    strict'}
      </>
    ),
  },
  {
    label: 'invalid type',
    icon: '✗',
    schema: (
      <>
        <span className="kw">const</span> registry = createRegistry(){'\n'}
        {'  '}.register(<span className="str">"search"</span>, {'{'}{'\n'}
        {'    '}input: z.object({'{'}{'\n'}
        {'      '}query: z.string().<span className="fn">min</span>(<span className="num">1</span>),{'\n'}
        {'      '}limit: z.number().<span className="fn">int</span>(){'\n'}
        {'               '}.<span className="fn">min</span>(<span className="num">1</span>).<span className="fn">max</span>(<span className="num">100</span>),{'\n'}
        {'    '}{'}'} ),{'\n'}
        {'  '}{'}'} ){'\n'}
        {'  '}.build();
      </>
    ),
    call: (
      <>
        <span className="cm">{'// ✗ malformed input from LLM'}</span>{'\n'}
        {'{'}{'\n'}
        {'  '}name: <span className="str">"search"</span>,{'\n'}
        {'  '}arguments: {'{'}{'\n'}
        {'    '}query: <span className="str">""</span>,        <span className="cm">{'// ← too short'}</span>{'\n'}
        {'    '}limit: <span className="num">9999</span>,    <span className="cm">{'// ← exceeds max'}</span>{'\n'}
        {'  '}{'}'}{'\n'}
        {'}'}
      </>
    ),
    result: 'err',
    message: (
      <>
        <span className="result-err">{'✗'} Input validation failed</span>{'\n\n'}
        {'  Tool "search" failed input validation.\n\n'}
        {'  The following fields are invalid:\n'}
        {'    • [query]: String must contain at least 1 character(s)\n'}
        {'    • [limit]: Number must be less than or equal to 100\n\n'}
        {'  Please correct your arguments and retry.'}
      </>
    ),
  },
  {
    label: 'unregistered tool',
    icon: '⚠',
    schema: (
      <>
        <span className="kw">const</span> registry = createRegistry(){'\n'}
        {'  '}.register(<span className="str">"search"</span>, {'{'} <span className="cm">{'/* ... */'}</span> {'}'}){'\n'}
        {'  '}.build();{'\n\n'}
        <span className="cm">{'// "delete_file" is NOT in registry'}</span>
      </>
    ),
    call: (
      <>
        <span className="cm">{'// ✗ unregistered tool call'}</span>{'\n'}
        {'{'}{'\n'}
        {'  '}name: <span className="str">"delete_file"</span>,{'\n'}
        {'  '}arguments: {'{'}{'\n'}
        {'    '}path: <span className="str">"/etc/passwd"</span>{'\n'}
        {'  '}{'}'}{'\n'}
        {'}'}
      </>
    ),
    result: 'err',
    message: (
      <>
        <span className="result-err">{'✗'} No schema registered for tool</span>{'\n\n'}
        {'  Tool "delete_file" failed input validation.\n\n'}
        {'  The following fields are invalid:\n'}
        {'    • [(registry)]: No schema registered for tool\n'}
        {'      "delete_file". Register a schema or switch\n'}
        {'      to soft mode.\n\n'}
        {'  Please correct your arguments and retry.'}
      </>
    ),
  },
  {
    label: 'soft mode',
    icon: '⚠︎',
    schema: (
      <>
        <span className="kw">const</span> wrapped = withValidation({'\n'}
        {'  '}registry,{'\n'}
        {'  '}handler,{'\n'}
        {'  '}{'{'}{'\n'}
        {'    '}mode: <span className="str">"soft"</span>, <span className="cm">{'// ← log, don\'t block'}</span>{'\n'}
        {'    '}onSoftViolation: (tool, phase, errs) ={'>'} {'{'}{'\n'}
        {'      '}metrics.<span className="fn">increment</span>(<span className="str">"violation"</span>, {'{'}tool{'}'});{'\n'}
        {'    '}{'}'}{'\n'}
        {'  '}{'}'}{'\n'}
        );
      </>
    ),
    call: (
      <>
        <span className="cm">{'// ✗ invalid, but soft mode enabled'}</span>{'\n'}
        {'{'}{'\n'}
        {'  '}name: <span className="str">"search"</span>,{'\n'}
        {'  '}arguments: {'{'}{'\n'}
        {'    '}query: <span className="str">""</span>,     <span className="cm">{'// ← invalid'}</span>{'\n'}
        {'    '}limit: <span className="num">500</span>,  <span className="cm">{'// ← invalid'}</span>{'\n'}
        {'  '}{'}'}{'\n'}
        {'}'}
      </>
    ),
    result: 'warn',
    message: (
      <>
        <span className="result-warn">{'⚠'} Soft-mode violation logged</span>{'\n\n'}
        {'  [mcp-schema-validator] Input violation for "search":\n'}
        {'    • [query]: String must contain at least 1 character(s)\n'}
        {'    • [limit]: Number must be less than or equal to 100\n\n'}
        {'  Handler invoked anyway (soft mode).\n'}
        {'  onSoftViolation() callback fired.'}
      </>
    ),
  },
]

const softPassMessage = (
  <>
    <span className="result-ok">{'✓'} Validation passed (soft mode)</span>{'\n\n'}
    {'  Handler invoked.'}
  </>
)

const softViolationMessage = (
  <>
    <span className="result-warn">{'⚠'} Soft-mode violation logged</span>{'\n\n'}
    {'  [mcp-schema-validator] Input violation for "search":\n'}
    {'    • [query]: String must contain at least 1 character(s)\n'}
    {'    • [limit]: Number must be less than or equal to 100\n\n'}
    {'  Handler invoked anyway (soft mode).\n'}
    {'  onSoftViolation() callback fired.'}
  </>
)

function App() {
  const [currentScenario, setCurrentScenario] = useState(0)
  const [currentMode, setCurrentMode] = useState<'strict' | 'soft'>('strict')
  const [showResult, setShowResult] = useState(false)
  const [resultData, setResultData] = useState<{ result: string; message: JSX.Element } | null>(null)
  const [runHint, setRunHint] = useState('click to simulate validation')
  const [copied, setCopied] = useState(false)
  const [flashClass, setFlashClass] = useState('')
  const flashTimeout = useRef<ReturnType<typeof setTimeout>>()

  const handleScenarioChange = useCallback((index: number) => {
    setCurrentScenario(index)
    setShowResult(false)
    setRunHint('click to simulate validation')
    setFlashClass('')
  }, [])

  const handleModeChange = useCallback((mode: 'strict' | 'soft') => {
    setCurrentMode(mode)
    setShowResult(false)
    setRunHint('click to simulate validation')
    setFlashClass('')
  }, [])

  const runValidation = useCallback(() => {
    const s = scenarios[currentScenario]
    let result: string
    let message: JSX.Element

    if (currentMode === 'soft' && s.result === 'err') {
      result = 'warn'
      message = softViolationMessage
    } else if (s.result === 'ok' && currentMode === 'soft') {
      result = 'ok'
      message = softPassMessage
    } else {
      result = s.result
      message = s.message
    }

    setResultData({ result, message })
    setShowResult(true)
    setRunHint(result === 'ok' ? '✓ passed' : result === 'warn' ? '⚠ logged' : '✗ blocked')

    const cls = result === 'ok' ? 'flash-ok' : result === 'warn' ? 'flash-warn' : 'flash-err'
    setFlashClass(cls)
    if (flashTimeout.current) clearTimeout(flashTimeout.current)
    flashTimeout.current = setTimeout(() => setFlashClass(''), 1800)
  }, [currentScenario, currentMode])

  const copyInstall = useCallback(() => {
    navigator.clipboard?.writeText('npm install @configkits/mcp-schema-validator').catch(() => {})
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }, [])

  const scenario = scenarios[currentScenario]

  return (
    <div className="wrap">
      <span className="badge">@configkits/mcp-schema-validator</span>

      <h1>
        Validate your <span>MCP tools</span>
        <br />
        at runtime.
      </h1>

      <p className="tagline">
        One-line middleware for MCP servers. Blocks malformed LLM inputs before
        they reach your handlers. Zod, Valibot, ArkType &mdash; your choice.
      </p>

      <div className="install">
        <span className="pmt">$</span>
        <code>npm install @configkits/mcp-schema-validator</code>
        <button className="copy-btn" onClick={copyInstall}>
          {copied ? 'copied!' : 'copy'}
        </button>
      </div>

      <p className="section-label">Interactive playground</p>

      <div className="controls-bar">
        <span className="controls-label">scenario:</span>
        <div className="scenarios-row">
          {scenarios.map((s, i) => (
            <div
              key={s.label}
              className={`scenario${i === currentScenario ? ' active' : ''}`}
              onClick={() => handleScenarioChange(i)}
            >
              <span className="scenario-icon">{s.icon}</span>
              <span className="scenario-name">{s.label}</span>
            </div>
          ))}
        </div>
        <div className="mode-toggle">
          <span className="mode-label">mode:</span>
          <div className="toggle-group">
            <button
              className={`toggle-opt${currentMode === 'strict' ? ' on' : ''}`}
              onClick={() => handleModeChange('strict')}
            >
              strict
            </button>
            <button
              className={`toggle-opt${currentMode === 'soft' ? ' on' : ''}`}
              onClick={() => handleModeChange('soft')}
            >
              soft
            </button>
          </div>
        </div>
      </div>

      <div className="playground">
        <div className="pg-header">
          <div className="pg-header-left">
            <div className="dot r" />
            <div className="dot y" />
            <div className="dot g" />
            <span className="filename">server.ts &mdash; mcp-schema-validator</span>
          </div>
        </div>

        <div className="editor-area">
          <div className="editor-pane">
            <div className="pane-label">schema registry</div>
            <div className="code-display">{scenario.schema}</div>
          </div>
          <div className="editor-pane">
            <div className="pane-label">incoming tool call</div>
            <div className="code-display">{scenario.call}</div>
          </div>
        </div>

        <div className="run-bar">
          <button className="run-btn" onClick={runValidation}>
            &#9654; validate
          </button>
          <span className="run-hint">{runHint}</span>
        </div>

        {showResult && resultData && (
          <div className="result-area">
            <pre>{resultData.message}</pre>
          </div>
        )}
      </div>

      <p className="section-label">Middleware pipeline</p>

      <div className="pipeline">
        <div className="pipe-row">
          <div className="pipe-node">
            <div className="pipe-box llm">LLM / Claude</div>
            <div className="pipe-label">caller</div>
          </div>
          <div className="pipe-arrow">&rarr;</div>
          <div className="pipe-node">
            <div className="pipe-box mw">withLogger()</div>
            <div className="pipe-label">logs</div>
          </div>
          <div className="pipe-arrow">&rarr;</div>
          <div className="pipe-node">
            <div className="pipe-box mw">withRateLimit()</div>
            <div className="pipe-label">60 rpm</div>
          </div>
          <div className="pipe-arrow">&rarr;</div>
          <div className="pipe-node">
            <div className={`pipe-box mw active-mw${flashClass ? ` ${flashClass}` : ''}`}>
              withValidation()
            </div>
            <div className="pipe-label">schema check</div>
          </div>
          <div className="pipe-arrow">&rarr;</div>
          <div className="pipe-node">
            <div className="pipe-box handler">handler()</div>
            <div className="pipe-label">your code</div>
          </div>
        </div>
        <p className="pipe-compose">
          compose(withLogger(), withRateLimit({'{'}maxRpm: 60{'}'}), withAuditLog(...)) &rarr; withValidation(registry, pipeline)
        </p>
      </div>

      <p className="section-label">Features</p>

      <div className="features">
        <div className="feat">
          <div className="feat-head">
            <div className="feat-icon g">&#x2713;</div>
            <span className="feat-title">Standard Schema compatible</span>
          </div>
          <div className="feat-body">
            Works with Zod v3/v4, Valibot, and ArkType. Swap your library
            without changing validator code.
          </div>
        </div>
        <div className="feat">
          <div className="feat-head">
            <div className="feat-icon b">&#9889;</div>
            <span className="feat-title">Type-safe registry</span>
          </div>
          <div className="feat-body">
            Infer TypeScript input/output types from schemas. Zero runtime
            overhead, zero duplication.
          </div>
        </div>
        <div className="feat">
          <div className="feat-head">
            <div className="feat-icon a">&#9878;</div>
            <span className="feat-title">Strict &amp; Soft modes</span>
          </div>
          <div className="feat-body">
            Block violations in production. Log-only in soft mode for gradual
            rollout with zero downtime risk.
          </div>
        </div>
        <div className="feat">
          <div className="feat-head">
            <div className="feat-icon p">&#8644;</div>
            <span className="feat-title">Composable middleware</span>
          </div>
          <div className="feat-body">
            Chain validation with rate-limiting, audit logging, and your own
            custom middleware layers.
          </div>
        </div>
      </div>

      <div className="links">
        <a
          className="link-btn"
          href="https://github.com/configkits/mcp-schema-validator"
          target="_blank"
          rel="noopener noreferrer"
        >
          GitHub &rarr;
        </a>
        <a
          className="link-btn"
          href="https://www.npmjs.com/package/@configkits/mcp-schema-validator"
          target="_blank"
          rel="noopener noreferrer"
        >
          npm &rarr;
        </a>
        <a
          className="link-btn"
          href="https://configkits.dev"
          target="_blank"
          rel="noopener noreferrer"
        >
          ConfigKits &rarr;
        </a>
      </div>
    </div>
  )
}

export default App
