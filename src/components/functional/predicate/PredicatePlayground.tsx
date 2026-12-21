import { useId, useState } from 'react';
import {
  PREDICATE_INPUTS,
  predicateExamples,
  testCallCode,
  type PredicateExampleId,
} from '@/engine/functional/predicate/predicate';
import { FunctionalMachine } from '@/components/functional/shared/FunctionalMachine';
import ui from '@/components/functional/shared/shared.module.css';
import styles from './PredicatePlayground.module.css';

const ORDER: readonly PredicateExampleId[] = ['lambda', 'and', 'or', 'negate'];

/** Animación de Predicate: entra un valor, sale true/false; and/or muestran el cortocircuito. */
export default function PredicatePlayground() {
  const [exampleId, setExampleId] = useState<PredicateExampleId>('lambda');
  const [input, setInput] = useState<string | null>(null);
  const [tested, setTested] = useState<readonly string[]>([]);
  const groupName = useId();

  const example = predicateExamples[exampleId];
  // Toda la lógica (resultado, pasos y cortocircuito) viene del motor.
  const evaluation = input === null ? null : example.predicate.evaluate(input);

  function choose(id: PredicateExampleId) {
    setExampleId(id);
    setInput(null);
    setTested([]);
  }

  function test(value: string) {
    setInput(value);
    setTested((prev) => (prev.includes(value) ? prev : [...prev, value]));
  }

  const lines = [...example.setup, example.declaration, ...(input === null ? [] : [testCallCode(example, input)])];
  const rows = PREDICATE_INPUTS.filter((v) => tested.includes(v));

  return (
    <div className={ui.playground}>
      <fieldset className={ui.choices}>
        <legend>Elige un Predicate</legend>
        {ORDER.map((id) => (
          <label key={id} className={ui.choice}>
            <input type="radio" name={groupName} value={id} checked={exampleId === id} onChange={() => choose(id)} />
            <span>
              <strong>{predicateExamples[id].title}</strong>
              <code>{predicateExamples[id].implementation}</code>
            </span>
          </label>
        ))}
      </fieldset>

      <fieldset className={ui.inputPicker}>
        <legend>
          Llama a <code>{example.variable}.test(…)</code> con:
        </legend>
        {PREDICATE_INPUTS.map((value) => (
          <button key={value} type="button" aria-pressed={input === value} onClick={() => test(value)}>
            "{value}"
          </button>
        ))}
      </fieldset>

      <FunctionalMachine
        interfaceName="Predicate<String>"
        method="boolean test(String t)"
        implementation={example.implementation}
        inputs={[
          {
            label: 't',
            value: input === null ? null : `"${input}"`,
            animationKey: `${exampleId}-in-${input}`,
          },
        ]}
        output={{
          label: 'boolean',
          value: evaluation ? String(evaluation.result) : null,
          animationKey: `${exampleId}-out-${input}`,
          tone: evaluation && !evaluation.result ? 'negative' : 'default',
        }}
        active={evaluation !== null}
      />

      <div className={ui.columns}>
        <div className={ui.historyBox}>
          <p className={ui.caption}>Qué se ha evaluado</p>
          {evaluation ? (
            <ol className={ui.evalSteps}>
              {evaluation.steps.map((step, i) => (
                <li key={`${exampleId}-${input}-${i}`} className={step.outcome === 'skipped' ? styles.stepSkipped : undefined}>
                  <span>{step.code}</span>
                  {step.outcome === 'skipped' ? (
                    <span className={styles.skippedLabel}>no se evalúa (cortocircuito)</span>
                  ) : (
                    <span className={step.outcome ? ui.true : ui.false}>→ {String(step.outcome)}</span>
                  )}
                </li>
              ))}
            </ol>
          ) : (
            <p className={ui.muted}>Elige un valor para llamar a test().</p>
          )}
          <p className={ui.note}>{example.note}</p>
        </div>

        <figure className={ui.codeFigure}>
          <figcaption className={ui.caption}>Código Java</figcaption>
          <pre tabIndex={0} aria-label="Código Java del ejemplo">
            <code>
              {lines.map((line, i) => (
                <span
                  key={`${exampleId}-${i}`}
                  className={i === lines.length - 1 && input !== null ? `${ui.line} ${ui.lineActive}` : ui.line}
                >
                  {line}
                  {i === lines.length - 1 && evaluation ? (
                    <span className={ui.comment}>{`  // ${evaluation.result}`}</span>
                  ) : null}
                  {'\n'}
                </span>
              ))}
            </code>
          </pre>
        </figure>
      </div>

      {rows.length > 0 ? (
        <div className={ui.historyBox}>
          <table className={styles.truthTable}>
            <caption className={`${ui.caption} ${styles.tableCaption}`}>
              Valores probados con {example.variable}
            </caption>
            <thead>
              <tr>
                <th scope="col">t</th>
                <th scope="col">test(t)</th>
                <th scope="col">Predicados evaluados</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((value) => {
                const ev = example.predicate.evaluate(value);
                const tests = ev.steps.filter((s) => s.kind === 'test');
                const run = tests.filter((s) => s.outcome !== 'skipped').length;
                return (
                  <tr key={value}>
                    <td>"{value}"</td>
                    <td className={ev.result ? ui.true : ui.false}>{String(ev.result)}</td>
                    <td>
                      {run} de {tests.length}
                      {run < tests.length ? ' (cortocircuito)' : ''}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : null}

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {evaluation && input !== null
          ? `${example.variable}.test("${input}") devuelve ${evaluation.result}. ${evaluation.steps
              .map((s) => (s.outcome === 'skipped' ? `${s.code} no se evalúa` : `${s.code} da ${s.outcome}`))
              .join('. ')}.`
          : ''}
      </p>
    </div>
  );
}
