import { useState } from 'react';
import { methodRefDeclaration, methodRefKinds } from '@/engine/lambda/lambdaContent';
import { InlineCode } from '@/components/common/InlineCode';
import ui from './shared.module.css';
import styles from './MethodRefCards.module.css';

/** Los cuatro tipos de referencia a método, con un botón para verlos como lambda. */
export default function MethodRefCards() {
  const [asLambda, setAsLambda] = useState<Readonly<Record<string, boolean>>>({});

  return (
    <ul className={styles.refCards}>
      {methodRefKinds.map((ref) => {
        const showLambda = asLambda[ref.id] ?? false;
        return (
          <li key={ref.id} className={styles.refCard}>
            <h3>{ref.kind}</h3>
            <pre className={ui.code} aria-live="polite">
              <code key={String(showLambda)} className={styles.refSwap}>
                {methodRefDeclaration(ref, showLambda)}
              </code>
            </pre>
            <button
              type="button"
              aria-pressed={showLambda}
              onClick={() => setAsLambda((prev) => ({ ...prev, [ref.id]: !showLambda }))}
            >
              {showLambda ? (
                <>
                  Ver como referencia (<code>{ref.reference}</code>)
                </>
              ) : (
                <>
                  Ver como lambda (<code>{ref.lambda}</code>)
                </>
              )}
            </button>
            <p>
              <InlineCode text={ref.explanation} />
            </p>
          </li>
        );
      })}
    </ul>
  );
}
