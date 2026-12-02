import { useEffect, useState } from 'react'
import { AcademyDiagram } from './AcademyDiagram'
import { academyLevels } from './academyLessons'
import './academy.css'

interface AcademyProps {
  onSolid?: (id: string) => void
  theme?: 'light' | 'dark'
}

const studioLessonKey = 'fontex-geocrochet-academy-progress-v1'
const lastStep = 2

function Icon({ name }: { name: 'book' | 'left' | 'right' | 'play' | 'pause' | 'check' | 'target' | 'tools' | 'practice' | 'warning' }) {
  const icons = {
    book: 'M4 19V5a2 2 0 0 1 2-2h13v16H6a2 2 0 0 0 0 4h13M8 7h7m-7 4h7',
    left: 'm14 6-6 6 6 6',
    right: 'm10 6 6 6-6 6',
    play: 'm8 5 11 7-11 7z',
    pause: 'M9 5v14m6-14v14',
    check: 'm5 12 4 4L19 6',
    target: 'M21 12a9 9 0 1 1-9-9 9 9 0 0 1 9 9zM17 12a5 5 0 1 1-5-5 5 5 0 0 1 5 5zM12 12v.01',
    tools: 'M4 8h16v13H4zM8 8V5a1 1 0 0 1 1-1h6a1 1 0 0 1 1 1v3M4 13h16m-9 0v2h2v-2',
    practice: 'm3 21 5-1L21 7l-4-4L4 16zm11-15 4 4M4 16l4 4',
    warning: 'M10.3 4.5 2.6 18a1.5 1.5 0 0 0 1.3 2.2h16.2a1.5 1.5 0 0 0 1.3-2.2L13.3 4.5a1.7 1.7 0 0 0-3 0zM12 9v4m0 3v.01',
  }
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" focusable="false" aria-hidden="true"><path d={icons[name]} /></svg>
}

function readProgress(): string[] {
  try {
    const value: unknown = JSON.parse(localStorage.getItem(studioLessonKey) ?? '[]')
    return Array.isArray(value) ? value.filter((entry): entry is string => typeof entry === 'string') : []
  } catch {
    return []
  }
}

export default function Academy({ onSolid, theme }: AcademyProps) {
  const [selection, setSelection] = useState({ level: 0, lesson: 0 })
  const [step, setStep] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [completed, setCompleted] = useState(readProgress)
  const level = academyLevels[selection.level]!
  const lesson = level.lessons[selection.lesson]!
  const solid = lesson.solid
  const lessonKey = `${selection.level}-${selection.lesson}`
  const isComplete = completed.includes(lessonKey)
  const totalLessons = academyLevels.reduce((count, item) => count + item.lessons.length, 0)

  useEffect(() => {
    if (!playing || step === lastStep) return
    const timer = window.setTimeout(() => {
      setStep(step + 1)
      if (step + 1 === lastStep) setPlaying(false)
    }, 4100)
    return () => window.clearTimeout(timer)
  }, [playing, step])

  function selectLesson(levelIndex: number, lessonIndex: number) {
    setSelection({ level: levelIndex, lesson: lessonIndex })
    setStep(0)
    setPlaying(false)
  }

  function changeStep(value: number) {
    setPlaying(false)
    setStep(value)
  }

  function togglePlayback() {
    if (!playing && step === lastStep) setStep(0)
    setPlaying(!playing)
  }

  function toggleCompleted() {
    const next = isComplete ? completed.filter(key => key !== lessonKey) : [...completed, lessonKey]
    setCompleted(next)
    try {
      localStorage.setItem(studioLessonKey, JSON.stringify(next))
    } catch {
      // Progress is still available while the academy is open.
    }
  }

  return <main className="academy" data-academy-theme={theme} aria-labelledby="academy-title">
    <header className="academy__intro">
      <div>
        <span className="academy__eyebrow"><Icon name="book" /> Guía interactiva</span>
        <h1 id="academy-title">Academia de crochet</h1>
        <p>Aprende a tejer desde la primera lazada y construye tus primeros sólidos.</p>
      </div>
      <div className="academy__progress">
        <label htmlFor="academy-progress">{completed.length} de {totalLessons} lecciones completadas</label>
        <progress id="academy-progress" value={completed.length} max={totalLessons} />
      </div>
    </header>

    <div className="academy__workspace">
      <nav className="academy__levels" aria-label="Niveles de crochet">
        {academyLevels.map((item, index) => {
          const levelCount = item.lessons.filter((_, lessonIndex) => completed.includes(`${index}-${lessonIndex}`)).length
          return <button key={item.name} type="button" className="academy__level" aria-pressed={selection.level === index} onClick={() => selectLesson(index, 0)}>
            <span className="academy__level-number">{index + 1}</span>
            <span className="academy__level-label"><strong>{item.name}</strong><small>{levelCount} de {item.lessons.length} completadas</small></span>
            <Icon name="right" />
          </button>
        })}
      </nav>

      <div className="academy__course">
        <header className="academy__course-header">
          <h2>{level.name}</h2>
          <p>{level.summary}</p>
          <nav aria-label="Lecciones del nivel" className="academy__lesson-list">
            {level.lessons.map((item, index) =>
              <button key={item.title} type="button" aria-pressed={selection.lesson === index} onClick={() => selectLesson(selection.level, index)}>
                {completed.includes(`${selection.level}-${index}`) && <Icon name="check" />}{item.title}
              </button>
            )}
          </nav>
        </header>

        <article className="academy__lesson" aria-labelledby="academy-lesson-title">
          <h3 id="academy-lesson-title">{lesson.title}</h3>
          <div className="academy__cards">
            <div><Icon name="target" /><div><h4>Objetivo</h4><p>{lesson.goal}</p></div></div>
            <div><Icon name="tools" /><div><h4>Materiales</h4><p>{lesson.materials}</p></div></div>
          </div>
          <div className="academy__steps">
            <div>
              <AcademyDiagram diagram={lesson.diagram} stage={step} title={lesson.title} />
              <div className="academy__controls">
                <button type="button" aria-label="Paso anterior" disabled={step === 0} onClick={() => changeStep(step - 1)}><Icon name="left" /></button>
                <button type="button" aria-label={playing ? 'Pausar animación' : 'Reproducir animación'} onClick={togglePlayback}><Icon name={playing ? 'pause' : 'play'} /></button>
                <button type="button" aria-label="Paso siguiente" disabled={step === lastStep} onClick={() => changeStep(step + 1)}><Icon name="right" /></button>
                <span aria-live="polite">Paso {step + 1} de {lesson.steps.length}</span>
              </div>
            </div>
            <ol className="academy__instructions" aria-label="Pasos de la lección">
              {lesson.steps.map((instruction, index) => <li key={instruction}>
                <button type="button" aria-current={index === step ? 'step' : undefined} onClick={() => changeStep(index)}>
                  <span>{index + 1}</span>{instruction}
                </button>
              </li>)}
            </ol>
          </div>
          <div className="academy__cards">
            <div><Icon name="warning" /><div><h4>Error frecuente</h4><p>{lesson.error}</p></div></div>
            <div><Icon name="practice" /><div><h4>Ejercicio práctico</h4><p>{lesson.exercise}</p></div></div>
          </div>
          <footer className="academy__actions">
            <button className="academy__complete" type="button" aria-pressed={isComplete} onClick={toggleCompleted}>
              <Icon name="check" />{isComplete ? 'Lección completada' : 'Marcar como completada'}
            </button>
            {solid && onSolid && <button className="academy__open-solid" type="button" onClick={() => onSolid(solid)}>Abrir en el taller <Icon name="right" /></button>}
          </footer>
        </article>
      </div>
    </div>
  </main>
}
