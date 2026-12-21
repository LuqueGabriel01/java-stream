import { useId, useState } from 'react';
import { runFallback, type FallbackMethod } from '@/engine/functional/supplier/optionalFallback';
import ui from '@/components/functional/shared/shared.module.css';
import styles from './OptionalFallbackDemo.module.css';

const METHODS: readonly FallbackMethod[] = ['orElse', 'orElseGet'];

/** Compara orElse y orElseGet para ver cuándo se ejecuta realmente el Supplier. */
export default function OptionalFallbackDemo() {
  const [present, setPresent] = useState(true);
  const toggleId = useId();

  return (
    <div className={ui.playground}>
      <div className={ui.actions}>
        <label htmlFor={toggleId} className={ui.toggle}>
          <input id={toggleId} type="checkbox" checked={present} onChange={(e) => setPresent(e.target.checked)} />
          El Optional tiene valor
        </label>
        <code className={styles.optionalState}>
          {present ? 'Optional<String> optional = Optional.of("Ana");' : 'Optional<String> optional = Optional.empty();'}
        </code>
      </div>

      <div className={ui.columns}>
        {METHODS.map((method) => {
          const run = runFallback(method, present);
          const wasted = run.defaultComputed && !run.defaultUsed;
          return (
            <section key={method} className={styles.compareCard} aria-label={method}>
              <h3 className={styles.compareTitle}>
                <code>{method}</code>
              </h3>
              <pre>
                <code>{run.code}</code>
              </pre>
              <p className={ui.caption}>Consola</p>
              <ol className={ui.console}>
                {run.log.map((line, i) => (
                  <li key={`${present}-${i}`}>{line}</li>
                ))}
              </ol>
              <p className={wasted ? `${styles.verdict} ${styles.verdictBad}` : `${styles.verdict} ${styles.verdictOk}`}>
                {wasted
                  ? '✗ Trabajo desperdiciado: se consultó la base de datos y el resultado se descartó.'
                  : run.defaultComputed
                    ? '✓ Se calculó el valor por defecto porque hacía falta.'
                    : '✓ No se ejecutó nombrePorDefecto(): el Supplier no se llamó.'}
              </p>
            </section>
          );
        })}
      </div>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {present
          ? 'Optional con valor: orElse ejecuta nombrePorDefecto() y descarta el resultado; orElseGet no lo ejecuta.'
          : 'Optional vacío: los dos ejecutan nombrePorDefecto() y devuelven "Invitado".'}
      </p>
    </div>
  );
}
