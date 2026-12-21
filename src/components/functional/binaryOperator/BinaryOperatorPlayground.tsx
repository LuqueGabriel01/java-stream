import { useId, useState } from 'react';
import {
  associativity,
  binaryCallCode,
  binaryOpExamples,
  commutativity,
  formatBin,
  type BinaryOpExampleId,
} from '@/engine/functional/binaryOperator/binaryOperator';
import { FunctionalMachine } from '@/components/functional/shared/FunctionalMachine';
import ui from '@/components/functional/shared/shared.module.css';
import styles from './BinaryOperatorPlayground.module.css';

const ORDER: readonly BinaryOpExampleId[] = ['sum', 'max', 'concat', 'subtract'];

/** Animación de BinaryOperator: entran dos T, sale un T; y sus propiedades para reduce. */
export default function BinaryOperatorPlayground() {
  const [exampleId, setExampleId] = useState<BinaryOpExampleId>('sum');
  const [pairIndex, setPairIndex] = useState<number | null>(null);
  const groupName = useId();

  const example = binaryOpExamples[exampleId];
  const pair = pairIndex === null ? null : example.pairs[pairIndex] ?? null;
  const result = pair ? example.apply(pair[0], pair[1]) : null;
  // Las propiedades se calculan en el motor con los valores del ejemplo.
  const assoc = associativity(example);
  const [c1, c2] = example.pairs[0]!;
  const comm = commutativity(example, c1, c2);

  function choose(id: BinaryOpExampleId) {
    setExampleId(id);
    setPairIndex(null);
  }

  const lines = [example.declaration, ...(pair ? [binaryCallCode(example, pair[0], pair[1])] : [])];
  const key = `${exampleId}-${pairIndex}`;

  return (
    <div className={ui.playground}>
      <fieldset className={ui.choices}>
        <legend>Elige un BinaryOperator</legend>
        {ORDER.map((id) => (
          <label key={id} className={ui.choice}>
            <input type="radio" name={groupName} value={id} checked={exampleId === id} onChange={() => choose(id)} />
            <span>
              <strong>{binaryOpExamples[id].title}</strong>
              <code>{binaryOpExamples[id].implementation}</code>
            </span>
          </label>
        ))}
      </fieldset>

      <fieldset className={ui.inputPicker}>
        <legend>
          Llama a <code>{example.variable}.apply(t1, t2)</code> con:
        </legend>
        {example.pairs.map(([a, b], i) => (
          <button key={i} type="button" aria-pressed={pairIndex === i} onClick={() => setPairIndex(i)}>
            ({formatBin(a)}, {formatBin(b)})
          </button>
        ))}
      </fieldset>

      <FunctionalMachine
        interfaceName={`BinaryOperator<${example.javaType}>`}
        method={`${example.javaType} apply(${example.javaType} t1, ${example.javaType} t2)`}
        implementation={example.implementation}
        inputs={[
          { label: 't1', value: pair ? formatBin(pair[0]) : null, animationKey: `${key}-1` },
          { label: 't2', value: pair ? formatBin(pair[1]) : null, animationKey: `${key}-2` },
        ]}
        output={{ label: example.javaType, value: result === null ? null : formatBin(result), animationKey: `${key}-out` }}
        active={result !== null}
      />

      <div className={ui.columns}>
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
                  {i === lines.length - 1 && result !== null ? (
                    <span className={ui.comment}>{`  // ${formatBin(result)}`}</span>
                  ) : null}
                  {'\n'}
                </span>
              ))}
            </code>
          </pre>
          <p className={ui.note}>{example.note}</p>
        </figure>

        <section className={ui.historyBox} aria-label="Propiedades para reduce">
          <p className={ui.caption}>¿Sirve para reduce? Propiedades</p>

          <div>
            <p className={styles.propertyTitle}>
              Asociativa:{' '}
              <span className={assoc.associative ? ui.true : ui.false}>
                {assoc.associative ? '✓ sí' : '✗ no'}
              </span>
            </p>
            <ul className={ui.evalSteps}>
              <li>
                <span>{assoc.left.code}</span>
                <span className={ui.true}>= {formatBin(assoc.left.value)}</span>
              </li>
              <li>
                <span>{assoc.right.code}</span>
                <span className={assoc.associative ? ui.true : ui.false}>= {formatBin(assoc.right.value)}</span>
              </li>
            </ul>
          </div>

          <div>
            <p className={styles.propertyTitle}>
              Conmutativa:{' '}
              <span className={comm.commutative ? ui.true : ui.muted}>
                {comm.commutative ? '✓ sí' : '✗ no'}
              </span>
            </p>
            <ul className={ui.evalSteps}>
              <li>
                <span>
                  {example.variable}({formatBin(c1)}, {formatBin(c2)})
                </span>
                <span>= {formatBin(comm.ab)}</span>
              </li>
              <li>
                <span>
                  {example.variable}({formatBin(c2)}, {formatBin(c1)})
                </span>
                <span>= {formatBin(comm.ba)}</span>
              </li>
            </ul>
          </div>

          <p className={ui.note}>
            {assoc.associative
              ? comm.commutative
                ? 'Perfecta para reduce, también en paralelo.'
                : 'Válida para reduce: solo se exige asociatividad. El stream respeta el orden de los elementos.'
              : 'Peligrosa en reduce: en paralelo Java puede agrupar de otra forma y el resultado cambiaría.'}
          </p>
        </section>
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {pair && result !== null
          ? `${example.variable}.apply(${formatBin(pair[0])}, ${formatBin(pair[1])}) devuelve ${formatBin(result)}.`
          : ''}
      </p>
    </div>
  );
}
