import { useState } from "react";
import { SiteHeader } from "../../components/ProductNavigation";
import { Button } from "../../components/ui/button";
import { classModelScene, classSolutionStep, classTopics, type ClassTopic } from "../../core/primitives/class-model";
import { CanvasReading } from "../primitives/CanvasReading";

export function ClassModelPage({ topicId }: { topicId: string }) {
  const topic = classTopics.find(({ id }) => id === topicId);
  return <div className="pc-app pc-public-page">
    <SiteHeader />
    <main className="pc-public-content">
      {topic ? <ModelActivity key={topic.id} topic={topic} /> : <>
        <h1>Clases modelo</h1>
        <ul className="space-y-3">{classTopics.map(({ id, title }) => <li key={id}>
          <a className="underline" href={"#/clase-modelo/" + id}>{title}</a>
        </li>)}</ul>
      </>}
    </main>
  </div>;
}

function ModelActivity({ topic }: { topic: ClassTopic }) {
  const [scene, setScene] = useState(() => classModelScene(topic));
  const [showSolution, setShowSolution] = useState(false);
  const practice = { ...scene, primitives: scene.primitives.filter((p) => p.presentationStep !== classSolutionStep) };
  const solution = { ...scene, primitives: scene.primitives.filter((p) => p.presentationStep === classSolutionStep) };
  return <>
    <p><a className="underline" href="#/clase-modelo">Clases modelo</a></p>
    <h1>{topic.title}</h1>
    <p>{topic.skill}</p>
    <CanvasReading scene={practice} practice onPracticeChange={(next) => {
      setScene({ ...next, primitives: [...next.primitives, ...solution.primitives] });
    }} />
    <Button variant="secondary" onClick={() => setShowSolution((current) => !current)} aria-expanded={showSolution}>
      {showSolution ? "Ocultar resolución" : "Ver resolución paso a paso"}
    </Button>
    {showSolution && <CanvasReading scene={solution} />}
  </>;
}
