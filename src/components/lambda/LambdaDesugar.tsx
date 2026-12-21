import { Fragment, useState, type KeyboardEvent } from 'react';
import { codeAt, predicateDesugaring, renderStep } from '@/engine/lambda/desugar';
import { InlineCode } from '@/components/common/InlineCode';
import { Stable } from '@/components/common/Stable';
import ui from './shared.module.css';
import styles from './LambdaDesugar.module.css';

const d = predicateDesugaring;
const LAST = d.steps.length - 1;

/**
 * De clase anónima a lambda, paso a paso.
 * Lo que sobra se marca con <del> (tachado en rojo) y lo nuevo con <ins> (verde):
 * son elementos semánticos, así que la diferencia no depende solo del color.
 */
function Code({ step }: { step: number }) {
  return (
    <pre className={ui.code} tabIndex={0} aria-label={`Código del paso ${step + 1}`}>
      <code key={step}>
        {renderStep(d, step).map((f, i) => {
          if (f.state === 'kept' || f.text.trim() === '') return <span key={i}>{f.text}</span>;
          const Mark = f.state === 'removing' ? 'del' : 'ins';
          // Se marca el código línea a línea, sin la sangría ni los espacios de los extremos.
          return (
            <span key={i}>
              {f.text.split('\n').map((line, j, lines) => {
                const [, lead = '', core = '', trail = ''] = /^(\s*)(.*?)(\s*)$/.exec(line) ?? [];
                return (
                  <Fragment key={j}>
                    {lead}
                    {core ? <Mark>{core}</Mark> : null}
                    {trail}
                    {j < lines.length - 1 ? '\n' : null}
                  </Fragment>
                );
              })}
            </span>
          );
        })}
      </code>
    </pre>
  );
}

function Legend({ step }: { step: number }) {
  const hasRemovals = renderStep(d, step).some((f) => f.state === 'removing');
  return (
    <p className={styles.legend}>
      {hasRemovals ? (
        <>
          <del>tachado</del> = sobra y desaparecerá en el siguiente paso.{' '}
        </>
      ) : null}
      {step > 0 ? (
        <>
          <ins>resaltado</ins> = acaba de aparecer.
        </>
      ) : null}
    </p>
  );
}

function Explanation({ step }: { step: number }) {
  const info = d.steps[step]!;
  return (
    <div className={styles.explanation}>
      <h3>
        Paso {step + 1} de {d.steps.length}: {info.title}
      </h3>
      <p>
        <InlineCode text={info.explanation} />
      </p>
    </div>
  );
}

const ALL_STEPS = d.steps.map((_, i) => i);

export default function LambdaDesugar() {
  const [step, setStep] = useState(0);
  const info = d.steps[step]!;

  function onKeyDown(e: KeyboardEvent<HTMLElement>) {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setStep((s) => Math.min(s + 1, LAST));
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setStep((s) => Math.max(s - 1, 0));
    }
  }

  return (
    <section className={ui.panel} aria-label="De clase anónima a lambda" onKeyDown={onKeyDown}>
      <ol className={styles.stepper} aria-label="Pasos">
        {d.steps.map((s, i) => (
          <li key={s.title}>
            <button
              type="button"
              className={i === step ? `${styles.stepDot} ${styles.stepDotActive}` : styles.stepDot}
              aria-current={i === step ? 'step' : undefined}
              onClick={() => setStep(i)}
            >
              <span className={styles.stepNumber}>{i + 1}</span>
              <span className={styles.stepTitle}>{s.title}</span>
            </button>
          </li>
        ))}
      </ol>

      {/* Zonas estables: miden lo que su paso más grande, para que los botones no se muevan. */}
      <Stable className={styles.fill} all={ALL_STEPS} current={step} keyOf={String} render={(s) => <Code step={s} />} />
      <Stable all={ALL_STEPS} current={step} keyOf={String} render={(s) => <Legend step={s} />} />
      <Stable
        className={styles.fill}
        all={ALL_STEPS}
        current={step}
        keyOf={String}
        render={(s) => <Explanation step={s} />}
      />

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        Paso {step + 1} de {d.steps.length}: {info.title}. {info.explanation.replaceAll('`', '')} Código resultante:{' '}
        {codeAt(d, step)}
      </p>

      <div className={styles.actions}>
        <button type="button" onClick={() => setStep((s) => Math.max(s - 1, 0))} disabled={step === 0}>
          ◀ Anterior
        </button>
        <button
          type="button"
          className={styles.primary}
          onClick={() => setStep((s) => (s === LAST ? 0 : s + 1))}
        >
          {step === LAST ? 'Volver a empezar' : 'Siguiente ▶'}
        </button>
      </div>
    </section>
  );
}
