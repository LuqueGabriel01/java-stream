import { useId, useState } from 'react';
import {
  COMPARATOR_LIST,
  COMPARATOR_PAIRS,
  comparatorExamples,
  meaning,
  sortWith,
  type ComparatorExampleId,
} from '@/engine/functional/comparator/comparator';
import { FunctionalMachine } from '@/components/functional/shared/FunctionalMachine';
import ui from '@/components/functional/shared/shared.module.css';
import styles from './ComparatorPlayground.module.css';

const ORDER: readonly ComparatorExampleId[] = ['natural', 'reverse', 'length', 'lengthThenName', 'longestFirst'];

const MEANING_TEXT = {
  before: 'negativo: o1 va antes que o2',
  tie: 'cero: empate, da igual el orden',
  after: 'positivo: o1 va después de o2',
} as const;

const q = (s: string) => `"${s}"`;

/** Animación de Comparator: entran dos T, sale un int cuyo signo decide el orden. */
export default function ComparatorPlayground() {
  const [exampleId, setExampleId] = useState<ComparatorExampleId>('natural');
  const [pairIndex, setPairIndex] = useState<number | null>(null);
  const groupName = useId();

  const example = comparatorExamples[exampleId];
  const pair = pairIndex === null ? null : COMPARATOR_PAIRS[pairIndex] ?? null;
  // Resultado exacto de Java y pasos de la comparación: salen del motor.
  const comparison = pair ? example.comparator.compare(pair[0], pair[1]) : null;
  const sorted = sortWith(example.comparator, COMPARATOR_LIST);
  const key = `${exampleId}-${pairIndex}`;

  const lines = [
    example.declaration,
    ...(pair ? [`int r = ${example.variable}.compare(${q(pair[0])}, ${q(pair[1])});`] : []),
  ];

  return (
    <div className={ui.playground}>
      <fieldset className={`${ui.choices} ${styles.choices}`}>
        <legend>Elige un Comparator</legend>
        {ORDER.map((id) => (
          <label key={id} className={ui.choice}>
            <input
              type="radio"
              name={groupName}
              value={id}
              checked={exampleId === id}
              onChange={() => {
                setExampleId(id);
              }}
            />
            <span>
              <strong>{comparatorExamples[id].title}</strong>
              <code>{comparatorExamples[id].comparator.code}</code>
            </span>
          </label>
        ))}
      </fieldset>

      <fieldset className={ui.inputPicker}>
        <legend>
          Llama a <code>{example.variable}.compare(o1, o2)</code> con:
        </legend>
        {COMPARATOR_PAIRS.map(([a, b], i) => (
          <button key={i} type="button" aria-pressed={pairIndex === i} onClick={() => setPairIndex(i)}>
            ({q(a)}, {q(b)})
          </button>
        ))}
      </fieldset>

      <FunctionalMachine
        interfaceName="Comparator<String>"
        method="int compare(String o1, String o2)"
        implementation={example.comparator.code}
        inputs={[
          { label: 'o1', value: pair ? q(pair[0]) : null, animationKey: `${key}-1` },
          { label: 'o2', value: pair ? q(pair[1]) : null, animationKey: `${key}-2` },
        ]}
        output={{ label: 'int', value: comparison ? String(comparison.result) : null, animationKey: `${key}-out` }}
        active={comparison !== null}
      />

      <div className={ui.columns}>
        <div className={ui.historyBox}>
          <p className={ui.caption}>Cómo se decide</p>
          {comparison && pair ? (
            <>
              <ol className={ui.evalSteps}>
                {comparison.steps.map((s, i) => (
                  <li key={`${key}-${i}`} className={s.kind === 'skip' ? styles.skipped : undefined}>
                    <span>{s.code}</span>
                    {s.result !== undefined ? <span>→ {s.result}</span> : null}
                  </li>
                ))}
              </ol>
              <p className={styles.verdict}>
                <strong>{comparison.result}</strong> = {MEANING_TEXT[meaning(comparison.result)]}
              </p>
            </>
          ) : (
            <p className={ui.muted}>Elige un par para llamar a compare().</p>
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
                  className={i === lines.length - 1 && pair ? `${ui.line} ${ui.lineActive}` : ui.line}
                >
                  {line}
                  {i === lines.length - 1 && comparison ? <span className={ui.comment}>{`  // ${comparison.result}`}</span> : null}
                  {'\n'}
                </span>
              ))}
            </code>
          </pre>
        </figure>
      </div>

      <div className={ui.historyBox}>
        <p className={ui.caption}>Ordenando una lista con este Comparator</p>
        <p className={styles.sortLine}>
          <code>{`[${COMPARATOR_LIST.join(', ')}]`}</code>
          <span aria-hidden="true"> → </span>
          <span className="sr-only"> ordenada queda </span>
          <code key={exampleId} className={styles.sorted}>{`[${sorted.join(', ')}]`}</code>
        </p>
        <p className={ui.note}>
          Java ordena de forma estable: si el Comparator da 0, los elementos conservan el orden que tenían.
        </p>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {comparison && pair
          ? `${example.variable}.compare(${pair[0]}, ${pair[1]}) devuelve ${comparison.result}: ${MEANING_TEXT[meaning(comparison.result)]}.`
          : ''}
      </p>
    </div>
  );
}
