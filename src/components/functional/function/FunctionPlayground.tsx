import { Fragment, useId, useState } from 'react';
import {
  applyCallCode,
  formatFnValue,
  functionExamples,
  type FnValue,
  type FunctionExampleId,
} from '@/engine/functional/function/function';
import { FunctionalMachine } from '@/components/functional/shared/FunctionalMachine';
import ui from '@/components/functional/shared/shared.module.css';
import styles from './FunctionPlayground.module.css';

const ORDER: readonly FunctionExampleId[] = ['length', 'andThen', 'compose', 'types'];

/** Animación de Function: entra un T, sale un R; andThen/compose muestran el orden real. */
export default function FunctionPlayground() {
  const [exampleId, setExampleId] = useState<FunctionExampleId>('length');
  const [input, setInput] = useState<FnValue | null>(null);
  const groupName = useId();

  const example = functionExamples[exampleId];
  const { fn } = example;
  // Resultado y orden de aplicación salen del motor.
  const application = input === null ? null : fn.apply(input);
  const isOrderExample = exampleId === 'andThen' || exampleId === 'compose';
  const other = exampleId === 'andThen' ? functionExamples.compose : functionExamples.andThen;

  function choose(id: FunctionExampleId) {
    setExampleId(id);
    setInput(null);
  }

  const lines = [...example.setup, example.declaration, ...(input === null ? [] : [applyCallCode(example, input)])];

  return (
    <div className={ui.playground}>
      <fieldset className={ui.choices}>
        <legend>Elige una Function</legend>
        {ORDER.map((id) => (
          <label key={id} className={ui.choice}>
            <input type="radio" name={groupName} value={id} checked={exampleId === id} onChange={() => choose(id)} />
            <span>
              <strong>{functionExamples[id].title}</strong>
              <code>{functionExamples[id].implementation}</code>
            </span>
          </label>
        ))}
      </fieldset>

      <fieldset className={ui.inputPicker}>
        <legend>
          Llama a <code>{example.variable}.apply(…)</code> con:
        </legend>
        {example.inputs.map((value) => (
          <button key={String(value)} type="button" aria-pressed={input === value} onClick={() => setInput(value)}>
            {formatFnValue(value)}
          </button>
        ))}
      </fieldset>

      <FunctionalMachine
        interfaceName={`Function<${fn.inType}, ${fn.outType}>`}
        method={`${fn.outType} apply(${fn.inType} t)`}
        implementation={example.implementation}
        inputs={[
          {
            label: `T = ${fn.inType}`,
            value: input === null ? null : formatFnValue(input),
            animationKey: `${exampleId}-in-${input}`,
          },
        ]}
        output={{
          label: `R = ${fn.outType}`,
          value: application ? formatFnValue(application.result) : null,
          animationKey: `${exampleId}-out-${input}`,
        }}
        active={application !== null}
      />

      <div className={ui.historyBox}>
        <p className={ui.caption}>Cómo se calcula (orden real de ejecución)</p>
        {application && input !== null ? (
          <ol className={styles.chain} aria-label="Cadena de aplicación">
            <li className={styles.chainValue}>{formatFnValue(input)}</li>
            {application.steps.map((step, i) => (
              <Fragment key={`${exampleId}-${input}-${i}`}>
                <li className={styles.chainFn} style={{ animationDelay: `calc(var(--anim) * ${i})` }}>
                  <span aria-hidden="true">→ </span>
                  <code>{step.fn}</code>
                  <span aria-hidden="true"> →</span>
                </li>
                <li className={styles.chainValue} style={{ animationDelay: `calc(var(--anim) * ${i + 0.5})` }}>
                  {formatFnValue(step.output)}
                </li>
              </Fragment>
            ))}
          </ol>
        ) : (
          <p className={ui.muted}>Elige un valor para llamar a apply().</p>
        )}
        {isOrderExample && input !== null ? (
          <p className={ui.identity}>
            Compáralo con el mismo valor: <code>{example.implementation}</code> →{' '}
            <strong>{application ? formatFnValue(application.result) : ''}</strong>, pero{' '}
            <code>{other.implementation}</code> → <strong>{formatFnValue(other.fn.apply(input).result)}</strong>
          </p>
        ) : null}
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
                {i === lines.length - 1 && application ? (
                  <span className={ui.comment}>{`  // ${formatFnValue(application.result)}`}</span>
                ) : null}
                {'\n'}
              </span>
            ))}
          </code>
        </pre>
      </figure>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {application && input !== null
          ? `${example.variable}.apply(${formatFnValue(input)}) devuelve ${formatFnValue(application.result)}. Orden: ${application.steps
              .map((s) => `${s.code} da ${formatFnValue(s.output)}`)
              .join(', luego ')}.`
          : ''}
      </p>
    </div>
  );
}
