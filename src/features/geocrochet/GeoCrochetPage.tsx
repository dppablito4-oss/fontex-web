import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowDownToLine,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Box,
  Check,
  ChevronDown,
  ChevronRight,
  Cone,
  Cylinder,
  Globe,
  ClipboardList,
  FolderOpen,
  Grid2X2,
  Layers3,
  Maximize,
  Minus,
  PanelRight,
  Plus,
  Pyramid,
  Palette,
  Network,
  RotateCcw,
  Search,
  Settings2,
  Triangle,
  X,
} from 'lucide-react'
import {
  applyOperator,
  catalog,
  generateSolid,
  meshMetrics,
  operators,
} from './core/geometry'
import {
  calibrateGauge,
  formatInstruction,
  generateCrochet,
  patternSvg,
  stitchNames,
} from './core/crochet'
import { unfold } from './core/unfolding'
import NetDiagram from './rendering/NetDiagram'
import {
  deleteProject,
  exportProject,
  listProjects,
  parseProject,
  saveProject,
} from './features/files'
import { useStudio, validateSettings } from './workspace'
import type { Settings } from './workspace'
import type { ComponentProps, FormEvent, ReactNode } from 'react'
import { SiteHeader } from '../../components/ProductNavigation'
import type { NetResponse } from './workers/net'
import './style.css'

const Viewer = lazy(() => import('./rendering/Viewer'))
const Academy = lazy(() => import('./features/Academy'))
const TextileSwatch = lazy(() => import('./rendering/TextileSwatch'))
type Mode = NonNullable<ComponentProps<typeof Viewer>['mode']>
type Page = 'Explorar' | 'Aprender' | 'Mis proyectos'
const views = [
  { id: 'Modelo 3D', label: 'Modelo 3D', icon: Box },
  { id: 'Desarrollo plano', label: 'Desarrollo', icon: Network },
  { id: 'Patrón de crochet', label: 'Patrón', icon: Grid2X2 },
  { id: 'Ensamblaje', label: 'Construir', icon: ClipboardList },
] as const
type View = (typeof views)[number]['id']
const fiberNames = {
  wool: 'Lana',
  cotton: 'Algodón',
  acrylic: 'Acrílico',
} as const

function solidIcon(id: string) {
  if (id === 'sphere') return Globe
  if (id === 'cylinder') return Cylinder
  if (id === 'cone' || id === 'frustum') return Cone
  if (id.includes('pyramid') || id.includes('tetrahedron')) return Pyramid
  if (id.includes('octahedron') || id.includes('icosahedron')) return Triangle
  return Box
}
const modes: { id: Mode; label: string }[] = [
  { id: 'math', label: 'Matemático' },
  { id: 'crochet', label: 'Crochet' },
  { id: 'exploded', label: 'Explosionado' },
  { id: 'fold', label: 'Plegado' },
  { id: 'assembly', label: 'Ensamblaje' },
  { id: 'transparent', label: 'Transparente' },
]
const exports = [
  ['pdf', 'PDF · Cuaderno de trabajo'],
  ['net-svg', 'SVG · Desarrollo plano'],
  ['pattern-svg', 'SVG · Patrón de puntos'],
  ['json', 'JSON · Proyecto editable'],
  ['glb', 'GLB · Modelo 3D'],
  ['png', 'PNG · Vista 3D'],
] as const
const fmt = (n: number, digits = 2) =>
  n.toLocaleString('es-ES', { maximumFractionDigits: digits })
const formatError = (error: unknown) =>
  error instanceof Error ? error.message : String(error)

function NumberField({
  label,
  value,
  onChange,
  min = 0.1,
  max = 500,
  step = 0.1,
}: {
  label: string
  value: number
  onChange: (n: number) => void
  min?: number
  max?: number
  step?: number
}) {
  const [draft, setDraft] = useState<string>()
  return (
    <label className="number-field">
      <span>{label}</span>
      <input
        type="number"
        aria-label={label}
        min={min}
        max={max}
        step={step}
        value={draft ?? value}
        onBlur={() => setDraft(undefined)}
        onChange={(event) => {
          const n = event.target.valueAsNumber
          if (Number.isFinite(n) && n >= min && n <= max) {
            setDraft(undefined)
            onChange(n)
          } else setDraft(event.target.value)
        }}
      />
    </label>
  )
}
function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>
}

export default function GeoCrochetPage() {
  const { settings, update, face, edge, select } = useStudio()
  const [page, setPage] = useState<Page>('Explorar')
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('Todas')
  const [mode, setMode] = useState<Mode>('crochet')
  const [tab, setTab] = useState<View>('Modelo 3D')
  const [right, setRight] = useState('Geometría')
  const [progress, setProgress] = useState(1)
  const [playing, setPlaying] = useState(false)
  const [options, setOptions] = useState(false)
  const [grid, setGrid] = useState(false)
  const [vertices, setVertices] = useState(false)
  const [axes, setAxes] = useState(false)
  const [edges, setEdges] = useState(true)
  const [dimensions, setDimensions] = useState(false)
  const [light, setLight] = useState(1)
  const [reset, setReset] = useState(0)
  const [zoom, setZoom] = useState<{ factor: number }>()
  const [alternative, setAlternative] = useState(0)
  const [individual, setIndividual] = useState(false)
  const [exportMenu, setExportMenu] = useState(false)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [projectId, setProjectId] = useState<string>()
  const [projectName, setProjectName] = useState('')
  const [projects, setProjects] = useState<
    Awaited<ReturnType<typeof listProjects>>
  >([])
  const [operator, setOperator] = useState('truncate')
  const [operand, setOperand] = useState(1 / 3)
  const [sample, setSample] = useState(false)
  const [inspector, setInspector] = useState(
    () => window.matchMedia('(min-width: 960px)').matches,
  )
  const library = useRef<HTMLDialogElement>(null)
  const solidSearch = useRef<HTMLInputElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const importInput = useRef<HTMLInputElement>(null)
  const { solid, size, height, sides, depth, topRatio, operations } = settings
  const generated = useMemo(() => {
    const base = generateSolid(solid, { size, height, sides, depth, topRatio })
    try {
      return {
        mesh: operations.reduce(
          (current, op) =>
            applyOperator(
              current,
              op.id as Parameters<typeof applyOperator>[1],
              op.id === 'extrude'
                ? { distance: op.value, faceId: op.faceId }
                : op.value,
            ),
          base,
        ),
        error: '',
      }
    } catch (error) {
      return { mesh: base, error: formatError(error) }
    }
  }, [solid, size, height, sides, depth, topRatio, operations])
  const { mesh } = generated
  const netRequest = useMemo(
    () => ({ mesh, alternative, individual }),
    [mesh, alternative, individual],
  )
  const [netReply, setNetReply] = useState<{
    request: typeof netRequest
    result: NetResponse
  }>()
  const result = netReply?.request === netRequest ? netReply.result : undefined
  const net = result && 'net' in result ? result.net : undefined
  const netError = result && 'error' in result ? result.error : ''
  useEffect(() => {
    const worker = new Worker(new URL('./workers/net.ts', import.meta.url), {
      type: 'module',
    })
    worker.onmessage = ({ data }: MessageEvent<NetResponse>) =>
      setNetReply({ request: netRequest, result: data })
    worker.onerror = () =>
      setNetReply({
        request: netRequest,
        result: { error: 'No se pudo calcular el desarrollo.' },
      })
    worker.postMessage(netRequest)
    return () => worker.terminate()
  }, [netRequest])
  const crochet = useMemo<ReturnType<typeof generateCrochet>>(() => {
    try {
      return generateCrochet(mesh, settings.gauge)
    } catch (error) {
      return {
        strategy: mesh.curved ? 'rounds' : 'faces',
        patterns: [],
        assembly: { pieces: [], seams: [], steps: [] },
        feasibility: {
          status: 'No recomendado con la configuración actual',
          reasons: [formatError(error)],
          suggestions: ['Reduce el tamaño o la densidad del tejido.'],
        },
      }
    }
  }, [mesh, settings.gauge])
  const activeFace = mesh.faces.find((item) => item.id === face)
  const selectedPattern =
    crochet.patterns.find(
      (pattern) => face && pattern.faceIds.includes(face),
    ) ?? crochet.patterns[0]
  const relatedSeam = crochet.assembly.seams.find(
    (seam) => seam.edgeId === edge,
  )
  const activeFaceStep = crochet.assembly.steps.findIndex(
    (step) => face && step.faceIds.includes(face),
  )
  const metrics = useMemo(() => meshMetrics(mesh), [mesh])
  useEffect(() => {
    if (page === 'Mis proyectos')
      void listProjects()
        .then(setProjects)
        .catch((error) => setMessage(formatError(error)))
  }, [page])
  useEffect(() => {
    if (!playing) return
    let timer = 0
    const start = performance.now()
    const animate = (now: number) => {
      const next = Math.min((now - start) / 3600, 1)
      setProgress(next)
      if (next < 1) timer = requestAnimationFrame(animate)
      else setPlaying(false)
    }
    timer = requestAnimationFrame(animate)
    return () => cancelAnimationFrame(timer)
  }, [playing])
  const chooseSolid = (id: string) => {
    update({ solid: id, operations: [], faceColors: {} })
    select()
    setAlternative(0)
    setIndividual(false)
    setProjectId(undefined)
    setProjectName('')
    library.current?.close()
    setPage('Explorar')
    setTab('Modelo 3D')
    setZoom(undefined)
  }
  const navigate = (next: Page) => {
    setPage(next)
    setPlaying(false)
    if (next === 'Explorar') setTab('Modelo 3D')
  }
  const openInspector = (panel: 'Geometría' | 'Tejido' | 'Constructor') => {
    navigate('Explorar')
    setRight(panel)
    setInspector(true)
    setMode(panel === 'Constructor' ? 'math' : 'crochet')
    setProgress(1)
  }
  const changeView = (view: View) => {
    setTab(view)
    setPlaying(false)
    setOptions(false)
  }
  const changeMode = (next: Mode) => {
    setMode(next)
    setPlaying(false)
    setProgress(next === 'fold' || next === 'assembly' ? 0 : 1)
  }
  const patchGauge = (patch: Partial<Settings['gauge']>) =>
    update({ gauge: { ...settings.gauge, ...patch } })
  const onFace = (id: string) => {
    if (mesh.faces.some((item) => item.id === id)) select(id)
  }
  const onEdge = (id: string) => select(face, id)
  const exportFile = async (format: (typeof exports)[number][0]) => {
    setExportMenu(false)
    setBusy(true)
    setMessage('')
    try {
      await exportProject(format, {
        mesh,
        net: net ?? unfold(mesh),
        crochet,
        gauge: settings.gauge,
        settings,
        selectedPattern,
        color: settings.color,
        name: projectName.trim() || mesh.name,
      })
      setMessage('Archivo exportado.')
    } catch (error) {
      setMessage(formatError(error))
    } finally {
      setBusy(false)
    }
  }
  const save = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    try {
      const saved = await saveProject({
        id: projectId,
        name: projectName.trim() || mesh.name,
        settings,
      })
      setProjectId(saved.id)
      setProjectName(saved.name)
      setProjects(await listProjects())
      setMessage('Proyecto guardado en este navegador.')
    } catch (error) {
      setMessage(formatError(error))
    }
  }
  const restore = (raw: object, id?: string, name?: string) => {
    const input = raw as Partial<Settings>
    if (!catalog.some((item) => item.id === input.solid))
      throw new Error('El proyecto no contiene un sólido del catálogo.')
    update(validateSettings(input))
    select()
    setAlternative(0)
    setIndividual(false)
    setProjectId(id)
    setProjectName(name ?? '')
    navigate('Explorar')
    setMode('crochet')
    setRight('Geometría')
  }
  const categories = Array.from(new Set(catalog.map((item) => item.category)))
  const normalize = (value: string) =>
    value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
  const visible = catalog.filter(
    (item) =>
      (category === 'Todas' || item.category === category) &&
      normalize(item.name).includes(normalize(query)),
  )
  const activeShape = catalog.find((item) => item.id === settings.solid)
  const solidStatus = selectedPattern?.status
  const assemblyStep =
    progress === 0
      ? undefined
      : crochet.assembly.steps[
          Math.min(
            crochet.assembly.steps.length - 1,
            Math.ceil(progress * crochet.assembly.steps.length) - 1,
          )
        ]
  return (
    <>
      <SiteHeader current="geocrochet" />
      <div className="geocrochet">
        <header className="topbar" aria-label="Barra de GeoCrochet">
          <button
            className="wordmark"
            onClick={() => navigate('Explorar')}
            aria-label="Inicio Fontex GeoCrochet"
          >
            <Box size={19} aria-hidden="true" /> <strong>GeoCrochet</strong>
          </button>
          <nav aria-label="Herramientas de GeoCrochet">
            <button
              onClick={() => {
                navigate('Explorar')
                library.current?.showModal()
                solidSearch.current?.focus()
              }}
              aria-haspopup="dialog"
              aria-controls="geo-library"
            >
              <Layers3 size={16} aria-hidden="true" /> Sólidos
            </button>
            <button
              onClick={() => openInspector('Constructor')}
              aria-pressed={
                page === 'Explorar' && inspector && right === 'Constructor'
              }
            >
              <Plus size={17} aria-hidden="true" /> Crear
            </button>
            <button
              onClick={() => openInspector('Tejido')}
              aria-pressed={
                page === 'Explorar' && inspector && right === 'Tejido'
              }
            >
              <Palette size={16} aria-hidden="true" /> Material
            </button>
            <button
              onClick={() => navigate('Aprender')}
              aria-current={page === 'Aprender' ? 'page' : undefined}
            >
              <BookOpen size={17} aria-hidden="true" /> Aprender
            </button>
            <button
              onClick={() => navigate('Mis proyectos')}
              aria-label="Mis proyectos"
              aria-current={page === 'Mis proyectos' ? 'page' : undefined}
            >
              <FolderOpen size={17} aria-hidden="true" /> Proyectos
            </button>
          </nav>
          <div className="header-actions">
            {page === 'Explorar' && (
              <button
                className="icon-button"
                onClick={() => setInspector(!inspector)}
                title={inspector ? 'Ocultar inspector' : 'Mostrar inspector'}
                aria-label={
                  inspector ? 'Ocultar inspector' : 'Mostrar inspector'
                }
                aria-expanded={inspector}
                aria-controls="geo-inspector"
              >
                <PanelRight size={17} />
              </button>
            )}
            <div className="export-wrap">
              <button
                className="primary"
                disabled={busy}
                onClick={() => setExportMenu(!exportMenu)}
                aria-expanded={exportMenu}
              >
                <ArrowDownToLine size={17} />{' '}
                <span>{busy ? 'Exportando…' : 'Exportar'}</span>
                <ChevronDown size={14} />
              </button>
              {exportMenu && (
                <div className="dropdown">
                  {exports.map(([format, label]) => (
                    <button
                      key={format}
                      onClick={() => void exportFile(format)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>
        </header>
        <dialog
          ref={library}
          className="library"
          id="geo-library"
          aria-labelledby="geo-library-title"
          onClick={(event) => {
            if (event.target === event.currentTarget)
              event.currentTarget.close()
          }}
        >
          <div className="dialog-title">
            <Layers3 size={18} aria-hidden="true" />
            <h2 id="geo-library-title">Biblioteca de sólidos</h2>
            <button
              className="icon-button"
              aria-label="Cerrar biblioteca"
              onClick={() => library.current?.close()}
            >
              <X size={17} />
            </button>
          </div>
          <label className="search">
            <Search size={16} />
            <input
              ref={solidSearch}
              placeholder="Buscar un sólido…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              aria-label="Buscar un sólido"
            />
          </label>
          <label className="category-select">
            <span>Categoría</span>
            <select
              aria-label="Categoría"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
            >
              <option>Todas</option>
              {categories.map((cat) => (
                <option key={cat}>{cat}</option>
              ))}
            </select>
          </label>
          <div className="catalog">
            {categories.map((cat) => {
              const items = visible.filter((item) => item.category === cat)
              return (
                items.length > 0 && (
                  <section key={cat}>
                    <h3>{cat}</h3>
                    {items.map((item) => {
                      const Shape = solidIcon(item.id)
                      return (
                        <button
                          key={item.id}
                          className={settings.solid === item.id ? 'chosen' : ''}
                          onClick={() => chooseSolid(item.id)}
                        >
                          <span className="catalog-icon">
                            <Shape size={18} aria-hidden="true" />
                          </span>
                          <span>{item.name}</span>
                          {settings.solid === item.id && (
                            <ChevronRight size={14} />
                          )}
                        </button>
                      )
                    })}
                  </section>
                )
              )
            })}
            {!visible.length && <Empty>Sin resultados.</Empty>}
          </div>
        </dialog>
        {message && (
          <div className="message" role="status">
            {message}
            <button aria-label="Cerrar mensaje" onClick={() => setMessage('')}>
              <X size={16} />
            </button>
          </div>
        )}
        {page === 'Aprender' ? (
          <Suspense fallback={<Empty>Cargando academia…</Empty>}>
            <Academy onSolid={chooseSolid} />
          </Suspense>
        ) : page === 'Mis proyectos' ? (
          <main className="projects">
            <h1>Mis proyectos</h1>
            <form
              onSubmit={(event) => {
                void save(event)
              }}
              className="save-form"
            >
              <input
                aria-label="Nombre del proyecto"
                placeholder={mesh.name}
                value={projectName}
                onChange={(e) => setProjectName(e.target.value)}
              />
              <button className="primary" type="submit">
                Guardar proyecto actual
              </button>
              <button
                className="secondary"
                type="button"
                onClick={() => importInput.current?.click()}
              >
                Importar JSON
              </button>
              <input
                hidden
                ref={importInput}
                type="file"
                accept=".json,application/json"
                onChange={(event) => {
                  const file = event.target.files?.[0]
                  event.target.value = ''
                  if (!file) return
                  void file
                    .text()
                    .then((text) => restore(parseProject(text).settings))
                    .catch((error: unknown) => setMessage(formatError(error)))
                }}
              />
            </form>
            {projects.length === 0 ? (
              <Empty>
                <FolderOpen size={30} /> Tus proyectos guardados aparecerán
                aquí.
              </Empty>
            ) : (
              projects.map((project) => (
                <div className="project-row" key={project.id}>
                  <div>
                    <strong>{project.name}</strong>
                    <small>
                      {new Date(project.updatedAt).toLocaleString('es')}
                    </small>
                  </div>
                  <button
                    className="secondary"
                    onClick={() => {
                      try {
                        restore(project.settings, project.id, project.name)
                      } catch (error) {
                        setMessage(formatError(error))
                      }
                    }}
                  >
                    Abrir
                  </button>
                  <button
                    className="icon-button"
                    aria-label={'Eliminar ' + project.name}
                    onClick={() => {
                      if (
                        window.confirm(
                          '¿Eliminar este proyecto de este navegador?',
                        )
                      )
                        void deleteProject(project.id)
                          .then(() => listProjects())
                          .then(setProjects)
                          .catch((error) => setMessage(formatError(error)))
                    }}
                  >
                    <X size={17} />
                  </button>
                </div>
              ))
            )}
          </main>
        ) : (
          <div className="layout" data-inspector={inspector}>
            <main className="workspace" aria-label="Lienzo de GeoCrochet">
              <div className="hero-heading">
                <div>
                  <h1>{mesh.name}</h1>
                  <p>
                    {activeShape?.category} <span aria-hidden="true">·</span>{' '}
                    {mesh.dimensions.map((n) => fmt(n, 1)).join(' × ')} cm
                  </p>
                </div>
                <nav className="work-tabs" aria-label="Vistas del sólido">
                  {views.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      className={tab === id ? 'active' : ''}
                      aria-pressed={tab === id}
                      onClick={() => changeView(id)}
                    >
                      <Icon size={17} aria-hidden="true" /> {label}
                    </button>
                  ))}
                </nav>
              </div>
              {generated.error && (
                <div className="warning" role="alert">
                  {generated.error}
                </div>
              )}
              <div className="geo-board">
                <section
                  className="viewer-card"
                  data-hidden={tab !== 'Modelo 3D'}
                  inert={tab !== 'Modelo 3D'}
                  aria-hidden={tab !== 'Modelo 3D'}
                >
                  <div className="stage" ref={stage}>
                    <Suspense
                      fallback={<Empty>Preparando el modelo 3D…</Empty>}
                    >
                      <Viewer
                        mesh={mesh}
                        net={net}
                        selectedFace={face}
                        selectedEdge={edge}
                        onSelectFace={onFace}
                        onSelectEdge={onEdge}
                        mode={mode}
                        progress={progress}
                        fiber={settings.fiber}
                        assemblySteps={crochet.assembly.steps}
                        stitchScale={settings.gauge.stitchesPer10cm / 30}
                        rowScale={settings.gauge.rowsPer10cm / 40}
                        color={settings.color}
                        faceColors={settings.faceColors}
                        showGrid={grid}
                        showEdges={edges}
                        showVertices={vertices}
                        showAxes={axes}
                        showDimensions={dimensions}
                        light={light}
                        resetKey={reset}
                        zoom={zoom}
                        relief={settings.relief / 100}
                      />
                    </Suspense>
                    <div
                      className="stage-tools"
                      role="group"
                      aria-label="Controles de cámara"
                    >
                      <button
                        title="Acercar"
                        aria-label="Acercar"
                        onClick={() => setZoom({ factor: 0.82 })}
                      >
                        <Plus size={17} />
                      </button>
                      <button
                        title="Alejar"
                        aria-label="Alejar"
                        onClick={() => setZoom({ factor: 1.22 })}
                      >
                        <Minus size={17} />
                      </button>
                      <button
                        title="Restablecer cámara"
                        aria-label="Restablecer cámara"
                        onClick={() => {
                          setZoom(undefined)
                          setReset(reset + 1)
                        }}
                      >
                        <RotateCcw size={16} />
                      </button>
                      <button
                        title="Pantalla completa"
                        aria-label="Pantalla completa"
                        onClick={() => {
                          if (document.fullscreenElement)
                            void document.exitFullscreen()
                          else if (stage.current?.requestFullscreen)
                            void stage.current
                              .requestFullscreen()
                              .catch((error: unknown) =>
                                setMessage(formatError(error)),
                              )
                        }}
                      >
                        <Maximize size={16} />
                      </button>
                    </div>
                    <div className="stage-modes">
                      <label>
                        <span className="sr-only">Modo de visualización</span>
                        <select
                          value={mode}
                          onChange={(event) =>
                            changeMode(event.target.value as Mode)
                          }
                        >
                          {modes.map((item) => (
                            <option value={item.id} key={item.id}>
                              {item.label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <button
                        className="icon-button"
                        title="Ajustes de vista"
                        aria-label="Ajustes de vista"
                        aria-expanded={options}
                        onClick={() => setOptions(!options)}
                      >
                        <Settings2 size={17} />
                      </button>
                    </div>
                    {options && (
                      <div className="view-options">
                        {[
                          [grid, setGrid, 'Cuadrícula'],
                          [edges, setEdges, 'Aristas'],
                          [vertices, setVertices, 'Vértices'],
                          [axes, setAxes, 'Ejes'],
                          [dimensions, setDimensions, 'Dimensiones'],
                        ].map(([checked, toggle, label]) => (
                          <label key={String(label)}>
                            <input
                              type="checkbox"
                              checked={Boolean(checked)}
                              onChange={(e) =>
                                (toggle as (value: boolean) => void)(
                                  e.target.checked,
                                )
                              }
                            />
                            {String(label)}
                          </label>
                        ))}
                        <NumberField
                          label="Iluminación"
                          value={light}
                          min={0.2}
                          max={3}
                          onChange={setLight}
                        />
                      </div>
                    )}
                    {mode === 'crochet' && (
                      <button
                        className="stage-material"
                        onClick={() => openInspector('Tejido')}
                      >
                        <span
                          className="fiber-dot"
                          style={{ background: settings.color }}
                        />{' '}
                        {fiberNames[settings.fiber]} <ChevronRight size={14} />
                      </button>
                    )}
                  </div>
                  {['fold', 'assembly', 'exploded'].includes(mode) && (
                    <div className="timeline">
                      <button
                        className="secondary"
                        onClick={() => setPlaying(!playing)}
                      >
                        {playing ? 'Pausar' : 'Reproducir'}
                      </button>
                      <input
                        type="range"
                        aria-label="Progreso de la animación"
                        min="0"
                        max="1"
                        step=".01"
                        value={progress}
                        onChange={(e) => {
                          setPlaying(false)
                          setProgress(+e.target.value)
                        }}
                      />
                      <span>{Math.round(progress * 100)} %</span>
                      {mode === 'assembly' && assemblyStep && (
                        <strong>{assemblyStep.title}</strong>
                      )}
                    </div>
                  )}
                </section>
                {tab !== 'Modelo 3D' && (
                  <section className="work-card" aria-label={tab}>
                    {tab === 'Desarrollo plano' && (
                      <div className="work-content">
                        <div className="section-head">
                          <div>
                            <h2>
                              {mesh.curved
                                ? 'Plantillas de la superficie'
                                : 'Desarrollo de caras'}
                            </h2>
                            <p>
                              {mesh.curved
                                ? 'Consulta la representación apropiada para esta superficie.'
                                : 'Selecciona una cara o una arista para ver su correspondencia.'}
                            </p>
                          </div>
                          {!mesh.curved && (
                            <div className="net-actions">
                              <button
                                className="secondary"
                                onClick={() => setIndividual(!individual)}
                              >
                                {individual
                                  ? 'Desarrollo conectado'
                                  : 'Piezas individuales'}
                              </button>
                              <button
                                className="secondary"
                                disabled={individual}
                                onClick={() => setAlternative((n) => n + 1)}
                              >
                                <RotateCcw size={15} /> Alternativa
                              </button>
                            </div>
                          )}
                        </div>
                        {net ? (
                          <NetDiagram
                            mesh={mesh}
                            net={net}
                            selectedFace={face}
                            selectedEdge={edge}
                            onSelectFace={onFace}
                            onSelectEdge={onEdge}
                            showDimensions
                            faceColors={settings.faceColors}
                          />
                        ) : (
                          <Empty>{netError || 'Calculando desarrollo…'}</Empty>
                        )}
                        {net && !net.valid && !mesh.curved && !individual && (
                          <p className="warning">
                            Se muestran piezas individuales porque la búsqueda
                            no encontró un desarrollo conectado sin
                            solapamientos.
                          </p>
                        )}
                      </div>
                    )}
                    {tab === 'Patrón de crochet' && (
                      <div className="work-content">
                        <div className="section-head">
                          <div>
                            <h2>{selectedPattern?.label ?? 'Patrón'}</h2>
                            <p>
                              {crochet.strategy === 'faces'
                                ? 'Tejido por caras'
                                : 'Tejido por rondas'}{' '}
                              {selectedPattern &&
                                '· ' +
                                  selectedPattern.rows.length +
                                  ' filas o rondas · ' +
                                  selectedPattern.totalStitches +
                                  ' puntos'}
                            </p>
                          </div>
                          {selectedPattern && (
                            <button
                              className="secondary"
                              onClick={() => void exportFile('pattern-svg')}
                            >
                              Exportar SVG
                            </button>
                          )}
                        </div>
                        {selectedPattern ? (
                          <>
                            <div
                              className="pattern-visual"
                              dangerouslySetInnerHTML={{
                                __html: patternSvg(selectedPattern),
                              }}
                            />
                            <p>
                              Dimensiones estimadas{' '}
                              {fmt(selectedPattern.estimatedDimensions.width)} ×{' '}
                              {fmt(selectedPattern.estimatedDimensions.height)}{' '}
                              cm. Desviación {fmt(selectedPattern.error.width)}{' '}
                              × {fmt(selectedPattern.error.height)} cm.
                            </p>
                            {selectedPattern.notes.map((note) => (
                              <p key={note} className="muted">
                                {note}
                              </p>
                            ))}
                            <p>
                              <strong>Remate:</strong>{' '}
                              {selectedPattern.finish
                                .map((op) =>
                                  formatInstruction(
                                    op,
                                    mesh.curved ? 'pb' : settings.gauge.stitch,
                                  ),
                                )
                                .join(' · ')}
                            </p>
                            <div className="rows">
                              <table>
                                <thead>
                                  <tr>
                                    <th>Fila o ronda</th>
                                    <th>Instrucciones</th>
                                    <th>Puntos útiles</th>
                                  </tr>
                                </thead>
                                <tbody>
                                  {selectedPattern.rows.map((row) => (
                                    <tr key={row.index}>
                                      <td>{row.index}</td>
                                      <td>{row.notation}</td>
                                      <td>{row.expectedStitchCount}</td>
                                    </tr>
                                  ))}
                                </tbody>
                              </table>
                            </div>
                          </>
                        ) : (
                          <Empty>
                            La configuración necesita un ajuste antes de generar
                            un patrón.
                          </Empty>
                        )}
                      </div>
                    )}
                    {tab === 'Ensamblaje' && (
                      <div className="work-content">
                        <div className="section-head">
                          <div>
                            <h2>Guía de construcción</h2>
                            <p>
                              {crochet.assembly.seams.length} correspondencias
                              de costura
                            </p>
                          </div>
                          {!mesh.curved && (
                            <button
                              className="secondary"
                              onClick={() => {
                                setTab('Modelo 3D')
                                setMode('assembly')
                                setProgress(0)
                                setPlaying(true)
                              }}
                            >
                              Animar unión
                            </button>
                          )}
                        </div>
                        <div className="piece-list">
                          {crochet.patterns.map((pattern) => (
                            <button
                              className="secondary"
                              key={pattern.id}
                              onClick={() => {
                                select(pattern.faceIds[0])
                                setTab('Patrón de crochet')
                              }}
                            >
                              {pattern.label} · {pattern.faceIds.length || 1}{' '}
                              pieza(s)
                            </button>
                          ))}
                        </div>
                        <ol className="assembly-steps">
                          {crochet.assembly.steps.map((step, i) => (
                            <li
                              key={i}
                              className={assemblyStep === step ? 'current' : ''}
                            >
                              <button
                                onClick={() => {
                                  select(step.faceIds[0], step.edgeIds[0])
                                  if (!mesh.curved) setTab('Modelo 3D')
                                  setMode(mesh.curved ? 'crochet' : 'assembly')
                                  setProgress(
                                    (i + 1) / crochet.assembly.steps.length,
                                  )
                                }}
                              >
                                <strong>{step.title}</strong>
                                <span>{step.description}</span>
                              </button>
                            </li>
                          ))}
                        </ol>
                        {crochet.assembly.seams.length > 0 && (
                          <div className="seams">
                            {crochet.assembly.seams.map((seam) => (
                              <button
                                className={
                                  'secondary' +
                                  (seam.edgeId === edge ? ' active' : '')
                                }
                                key={seam.edgeId}
                                onClick={() => {
                                  onEdge(seam.edgeId)
                                  setRight('Geometría')
                                  setInspector(true)
                                }}
                              >
                                {seam.edgeId} · {seam.faces.join(' ↔ ')} ·{' '}
                                {seam.counts.join(' / ')}
                                {seam.warning ? ' ⚠' : ''}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </section>
                )}
              </div>
              <div className="board-status">
                <span>
                  <span className="status-dot" />
                  {solidStatus === 'Experimental'
                    ? 'Patrón experimental'
                    : selectedPattern
                      ? 'Validación computacional'
                      : 'Modelo matemático'}
                </span>
                {activeFace && <span>Cara {activeFace.id}</span>}
                {tab === 'Modelo 3D' && (
                  <span className="orbit-help">
                    Arrastra para girar · rueda o usa + y − para acercar y
                    alejar
                  </span>
                )}
              </div>
            </main>
            {inspector && (
              <aside
                className="inspector"
                id="geo-inspector"
                aria-label="Inspector"
              >
                <div className="aside-title">
                  <Settings2 size={17} aria-hidden="true" />
                  <h2>Inspector</h2>
                  <button
                    className="icon-button"
                    onClick={() => setInspector(false)}
                    aria-label="Cerrar inspector"
                  >
                    <X size={16} />
                  </button>
                </div>
                <div className="inspector-tabs">
                  {['Geometría', 'Tejido', 'Constructor'].map((item) => (
                    <button
                      key={item}
                      onClick={() => setRight(item)}
                      className={right === item ? 'active' : ''}
                      aria-pressed={right === item}
                    >
                      {item}
                    </button>
                  ))}
                </div>
                {right === 'Geometría' && (
                  <>
                    <section>
                      <h3>Propiedades del sólido</h3>
                      {!mesh.curved && (
                        <div className="metric-grid">
                          {[
                            [mesh.faces.length, 'Caras'],
                            [mesh.edges.length, 'Aristas'],
                            [mesh.vertices.length, 'Vértices'],
                          ].map(([n, label]) => (
                            <div key={label}>
                              <strong>{n}</strong>
                              <span>{label}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      <dl>
                        <div>
                          <dt>Área superficial ideal</dt>
                          <dd>{fmt(metrics.area)} cm²</dd>
                        </div>
                        <div>
                          <dt>Volumen ideal</dt>
                          <dd>{fmt(metrics.volume)} cm³</dd>
                        </div>
                        {!mesh.curved && (
                          <div>
                            <dt>Característica de Euler</dt>
                            <dd>
                              {mesh.vertices.length -
                                mesh.edges.length +
                                mesh.faces.length}
                            </dd>
                          </div>
                        )}
                        <div>
                          <dt>Dimensiones</dt>
                          <dd>
                            {mesh.dimensions.map((n) => fmt(n, 1)).join(' × ')}{' '}
                            cm
                          </dd>
                        </div>
                      </dl>
                      <details>
                        <summary>Fórmulas y mediciones</summary>
                        {!mesh.curved ? (
                          <>
                            <p>
                              Euler: {mesh.vertices.length} −{' '}
                              {mesh.edges.length} + {mesh.faces.length} ={' '}
                              {mesh.vertices.length -
                                mesh.edges.length +
                                mesh.faces.length}
                              .
                            </p>
                            <p>
                              Área total = suma de las áreas de las caras.
                              Volumen = suma de los volúmenes orientados de los
                              tetraedros con vértice común en el origen.
                            </p>
                            {mesh.id === 'cube' &&
                              settings.operations.length === 0 && (
                                <p>
                                  A = 6 × {fmt(settings.size)}² ={' '}
                                  {fmt(metrics.area)} cm². V ={' '}
                                  {fmt(settings.size)}³ = {fmt(metrics.volume)}{' '}
                                  cm³.
                                </p>
                              )}
                            <p>
                              Centro (
                              {mesh.center.map((n) => fmt(n)).join(', ')}) cm.{' '}
                              {Array.from(
                                new Set(
                                  mesh.faces.map(
                                    (item) => item.vertices.length,
                                  ),
                                ),
                              )
                                .sort((a, b) => a - b)
                                .map(
                                  (n) =>
                                    mesh.faces.filter(
                                      (item) => item.vertices.length === n,
                                    ).length +
                                    ' caras de ' +
                                    n +
                                    ' lados',
                                )
                                .join(' · ')}
                              .
                            </p>
                          </>
                        ) : (
                          <p>
                            {mesh.curved.kind === 'sphere'
                              ? 'A = 4πr² y V = 4πr³/3.'
                              : 'A = π(r² + R² + (r + R)g) y V = πh(r² + rR + R²)/3.'}{' '}
                            Radio de base {fmt(mesh.curved.radius)} cm. Altura{' '}
                            {fmt(mesh.curved.height)} cm.
                          </p>
                        )}
                        {metrics.inradius !== null && (
                          <p>Radio inscrito {fmt(metrics.inradius)} cm.</p>
                        )}
                        {metrics.circumradius !== null && (
                          <p>
                            Radio circunscrito {fmt(metrics.circumradius)} cm.
                          </p>
                        )}
                        {metrics.symmetry !== null && (
                          <p>Simetrías espaciales {metrics.symmetry}.</p>
                        )}
                        <p>
                          Centroide (
                          {metrics.centroid.map((n) => fmt(n)).join(', ')}) cm.
                        </p>
                        <p>
                          El volumen del tejido relleno depende de la tensión,
                          las costuras y el relleno. No se calcula un volumen
                          físico sin mediciones.
                        </p>
                      </details>
                    </section>
                    <section>
                      <h3>Dimensiones del proyecto</h3>
                      <NumberField
                        label={
                          mesh.curved ? 'Diámetro (cm)' : 'Tamaño base (cm)'
                        }
                        value={settings.size}
                        onChange={(size) => update({ size })}
                      />
                      <button
                        className="text-link"
                        onClick={() => setRight('Constructor')}
                      >
                        Abrir constructor <ArrowRight size={14} />
                      </button>
                    </section>
                    {activeFace && (
                      <section>
                        <h3>Cara {activeFace.id}</h3>
                        <dl>
                          <div>
                            <dt>Área</dt>
                            <dd>{fmt(activeFace.area)} cm²</dd>
                          </div>
                          <div>
                            <dt>Perímetro</dt>
                            <dd>{fmt(activeFace.perimeter)} cm</dd>
                          </div>
                        </dl>
                        <p className="muted">
                          Ángulos{' '}
                          {activeFace.angles
                            .map((n) => fmt(n, 1) + '°')
                            .join(' · ')}
                        </p>
                        <label className="color-field">
                          Color de la cara
                          <input
                            type="color"
                            value={
                              settings.faceColors[activeFace.id] ??
                              settings.color
                            }
                            onChange={(e) =>
                              update({
                                faceColors: {
                                  ...settings.faceColors,
                                  [activeFace.id]: e.target.value,
                                },
                              })
                            }
                          />
                        </label>
                        <button
                          className="text-link"
                          onClick={() => setTab('Patrón de crochet')}
                        >
                          Ver su patrón <ArrowRight size={14} />
                        </button>
                        {activeFaceStep >= 0 && (
                          <button
                            className="text-link"
                            onClick={() => {
                              setTab('Ensamblaje')
                              setMode('assembly')
                              setProgress(
                                (activeFaceStep + 1) /
                                  crochet.assembly.steps.length,
                              )
                            }}
                          >
                            Ver paso {activeFaceStep + 1} de ensamblaje{' '}
                            <ArrowRight size={14} />
                          </button>
                        )}
                      </section>
                    )}
                    {relatedSeam && (
                      <section>
                        <h3>Arista {relatedSeam.edgeId}</h3>
                        <p>
                          {relatedSeam.faces.join(' ↔ ')} ·{' '}
                          {relatedSeam.counts.join(' / ')} puntos
                        </p>
                        {relatedSeam.warning && (
                          <p className="warning">
                            Los lados tienen densidades distintas. Distribuye la
                            unión solo después de comprobar las piezas.
                          </p>
                        )}
                        <p>
                          {fmt(
                            mesh.edges.find((item) => item.id === edge)
                              ?.length ?? 0,
                          )}{' '}
                          cm ·{' '}
                          {fmt(
                            mesh.edges.find((item) => item.id === edge)
                              ?.dihedral ?? 0,
                          )}
                          ° diedro
                        </p>
                      </section>
                    )}
                  </>
                )}
                {right === 'Tejido' && (
                  <>
                    <section>
                      <h3>Material y textura</h3>
                      <Suspense fallback={<Empty>Cargando muestra…</Empty>}>
                        <TextileSwatch
                          fiber={settings.fiber}
                          color={settings.color}
                        />
                      </Suspense>
                      <label className="relief-field">
                        <span>
                          Relieve visual <output>{settings.relief} %</output>
                        </span>
                        <input
                          type="range"
                          min="0"
                          max="100"
                          step="1"
                          aria-label="Relieve visual"
                          value={settings.relief}
                          onChange={(event) =>
                            update({ relief: event.target.valueAsNumber })
                          }
                        />
                      </label>
                      <details className="texture-info">
                        <summary>Cómo se hace la textura</summary>
                        <p>
                          GeoCrochet dibuja bucles y fibras en un mosaico. El
                          visor usa su color y calcula cómo incide la luz sobre
                          el relieve y la rugosidad del hilo.
                        </p>
                        <p>
                          La densidad de tu muestra fija cuántos bucles se ven
                          por centímetro. El deslizador cambia solo el relieve
                          visual. La carta de puntos se calcula en el patrón.
                        </p>
                      </details>
                      <label className="number-field">
                        <span>Fibra</span>
                        <select
                          value={settings.fiber}
                          onChange={(e) => {
                            const fiber = e.target.value as Settings['fiber']
                            update({
                              fiber,
                              gauge: {
                                ...settings.gauge,
                                yarn: fiberNames[fiber],
                              },
                            })
                          }}
                        >
                          <option value="wool">Lana</option>
                          <option value="cotton">Algodón</option>
                          <option value="acrylic">Acrílico</option>
                        </select>
                      </label>
                      <NumberField
                        label="Grosor del hilo (mm)"
                        value={settings.gauge.thicknessMm}
                        min={0.1}
                        max={20}
                        onChange={(thicknessMm) => patchGauge({ thicknessMm })}
                      />
                      <NumberField
                        label="Ganchillo (mm)"
                        value={settings.gauge.hookMm}
                        min={0.5}
                        max={25}
                        onChange={(hookMm) => patchGauge({ hookMm })}
                      />
                      <label className="color-field">
                        Color de la fibra
                        <input
                          type="color"
                          value={settings.color}
                          onChange={(e) => update({ color: e.target.value })}
                        />
                      </label>
                      <label className="number-field">
                        <span>Punto principal</span>
                        <select
                          value={settings.gauge.stitch}
                          disabled={Boolean(mesh.curved)}
                          onChange={(e) =>
                            patchGauge({
                              stitch: e.target
                                .value as Settings['gauge']['stitch'],
                            })
                          }
                        >
                          {Object.entries(stitchNames).map(([id, label]) => (
                            <option key={id} value={id}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <p className="muted">
                        {mesh.curved
                          ? 'El tejido circular utiliza punto bajo. '
                          : ''}
                        Calibra la muestra con el mismo punto, hilo y ganchillo.
                      </p>
                    </section>
                    <section>
                      <h3>Densidad del tejido</h3>
                      <NumberField
                        label="Puntos por 10 cm"
                        value={settings.gauge.stitchesPer10cm}
                        min={1}
                        max={100}
                        onChange={(stitchesPer10cm) =>
                          patchGauge({ stitchesPer10cm })
                        }
                      />
                      <NumberField
                        label="Filas por 10 cm"
                        value={settings.gauge.rowsPer10cm}
                        min={1}
                        max={100}
                        onChange={(rowsPer10cm) => patchGauge({ rowsPer10cm })}
                      />
                      <NumberField
                        label="Margen de costura (cm)"
                        value={settings.gauge.seamAllowanceCm}
                        min={0}
                        max={10}
                        onChange={(seamAllowanceCm) =>
                          patchGauge({ seamAllowanceCm })
                        }
                      />
                      <button
                        className="text-link"
                        onClick={() => setSample(!sample)}
                      >
                        Calibrar con una muestra <ChevronRight size={14} />
                      </button>
                      {sample && (
                        <form
                          className="sample-form"
                          onSubmit={(event) => {
                            event.preventDefault()
                            const form = new FormData(event.currentTarget)
                            try {
                              const calibrated = calibrateGauge({
                                stitches: Number(form.get('stitches')),
                                rows: Number(form.get('rows')),
                                widthCm: Number(form.get('width')),
                                heightCm: Number(form.get('height')),
                              })
                              validateSettings({
                                ...settings,
                                gauge: { ...settings.gauge, ...calibrated },
                              })
                              patchGauge(calibrated)
                              setMessage(
                                'Densidad actualizada a partir de tu muestra.',
                              )
                            } catch (error) {
                              setMessage(formatError(error))
                            }
                          }}
                        >
                          {[
                            ['stitches', 'Puntos'],
                            ['rows', 'Filas'],
                            ['width', 'Anchura (cm)'],
                            ['height', 'Altura (cm)'],
                          ].map(([name, label]) => (
                            <label key={name}>
                              {label}
                              <input
                                name={name}
                                type="number"
                                step=".1"
                                required
                                min=".1"
                                defaultValue={
                                  name === 'stitches'
                                    ? 20
                                    : name === 'rows'
                                      ? 22
                                      : 10
                                }
                              />
                            </label>
                          ))}
                          <button className="secondary" type="submit">
                            Aplicar muestra
                          </button>
                        </form>
                      )}
                    </section>
                  </>
                )}
                {right === 'Constructor' && (
                  <>
                    <section>
                      <h3>Constructor paramétrico</h3>
                      <NumberField
                        label={
                          mesh.curved ? 'Diámetro (cm)' : 'Tamaño base (cm)'
                        }
                        value={settings.size}
                        onChange={(size) => update({ size })}
                      />
                      <NumberField
                        label="Profundidad (cm)"
                        value={settings.depth}
                        onChange={(depth) => update({ depth })}
                      />
                      <NumberField
                        label="Proporción del radio superior"
                        value={settings.topRatio}
                        onChange={(topRatio) => update({ topRatio })}
                        min={0.01}
                        max={0.99}
                        step={0.01}
                      />
                      <NumberField
                        label="Altura (cm)"
                        value={settings.height}
                        onChange={(height) => update({ height })}
                      />
                      <NumberField
                        label="Lados de la base"
                        value={settings.sides}
                        min={3}
                        max={16}
                        step={1}
                        onChange={(sides) =>
                          update({ sides: Math.round(sides) })
                        }
                      />
                      <p className="muted">
                        La altura y los lados se aplican a las familias
                        compatibles.
                      </p>
                    </section>
                    <section>
                      <h3>Operadores geométricos</h3>
                      <label className="number-field">
                        <span>Operador</span>
                        <select
                          value={operator}
                          onChange={(e) => {
                            setOperator(e.target.value)
                            setOperand(
                              e.target.value === 'truncate' ? 1 / 3 : 1,
                            )
                          }}
                        >
                          {operators.map(({ id, name, symbol }) => (
                            <option key={id} value={id}>
                              {symbol ? symbol + ' · ' : ''}
                              {name}
                            </option>
                          ))}
                        </select>
                      </label>
                      <NumberField
                        label="Parámetro"
                        value={operand}
                        onChange={setOperand}
                        min={-360}
                        max={360}
                        step={0.01}
                      />
                      <button
                        className="secondary"
                        onClick={() => {
                          try {
                            if (settings.operations.length >= 12)
                              throw new Error(
                                'El constructor admite hasta 12 operaciones por proyecto.',
                              )
                            applyOperator(
                              mesh,
                              operator as Parameters<typeof applyOperator>[1],
                              operator === 'extrude'
                                ? { distance: operand, faceId: face }
                                : operand,
                            )
                            select()
                            update({
                              operations: [
                                ...settings.operations,
                                {
                                  id: operator,
                                  value: operand,
                                  faceId:
                                    operator === 'extrude' ? face : undefined,
                                },
                              ],
                            })
                          } catch (error) {
                            setMessage(formatError(error))
                          }
                        }}
                      >
                        Aplicar operador
                      </button>
                      {settings.operations.length > 0 && (
                        <div className="operations">
                          <p>
                            {settings.operations
                              .map((item) => item.id)
                              .join(' → ')}
                          </p>
                          <button
                            className="text-link"
                            onClick={() => {
                              select()
                              update({
                                operations: settings.operations.slice(0, -1),
                              })
                            }}
                          >
                            <ArrowLeft size={15} /> Deshacer
                          </button>
                        </div>
                      )}
                    </section>
                  </>
                )}
                <section className="feasibility">
                  <div>
                    <Check size={16} />
                    <h3>Viabilidad del tejido</h3>
                  </div>
                  <strong>{crochet.feasibility.status}</strong>
                  <p>
                    {crochet.feasibility.reasons[0] ??
                      'Evaluación basada en medidas, densidad y costuras.'}
                  </p>
                  {(crochet.feasibility.reasons.length > 1 ||
                    crochet.feasibility.suggestions.length > 0) && (
                    <details>
                      <summary>Ver evaluación</summary>
                      {[
                        ...crochet.feasibility.reasons,
                        ...crochet.feasibility.suggestions,
                      ].map((text, i) => (
                        <p key={i}>{text}</p>
                      ))}
                    </details>
                  )}
                  <small>Estimación computacional · sin prueba física</small>
                </section>
              </aside>
            )}
          </div>
        )}
      </div>
    </>
  )
}
