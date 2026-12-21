import { useState } from 'react';
import { isCorrect, quizItems, score } from '@/engine/lambda/lambdaContent';
import { InlineCode } from '@/components/common/InlineCode';
import ui from './shared.module.css';
import styles from './LambdaQuiz.module.css';

/** Test "¿compila?": verificado contra javac con `npm run verify:java`. */
export default function LambdaQuiz() {
  const [answers, setAnswers] = useState<Readonly<Record<string, boolean>>>({});
  // Última pregunta respondida: recibe el foco (los botones desaparecen al responder).
  const [last, setLast] = useState<string | null>(null);
  const result = score(quizItems, answers);
  const lastItem = quizItems.find((q) => q.id === last);

  function answer(id: string, value: boolean) {
    setAnswers((prev) => (id in prev ? prev : { ...prev, [id]: value }));
    setLast(id);
  }

  return (
    <section className={ui.panel} aria-label="Test: ¿compila?">
      <p className={styles.score}>
        {result.answered === 0
          ? `${result.total} lambdas. ¿Cuáles compilan?`
          : `Aciertos: ${result.correct} de ${result.answered} respondidas (${result.total} en total).`}
        {result.answered > 0 ? (
          <button type="button" className={styles.linkButton} onClick={() => {
              setAnswers({});
              setLast(null);
            }}>
            Reiniciar
          </button>
        ) : null}
      </p>

      <ol className={styles.quiz}>
        {quizItems.map((item) => {
          const given = answers[item.id];
          const answered = given !== undefined;
          const right = answered && isCorrect(item, given);
          return (
            <li
              key={item.id}
              className={
                answered ? `${styles.quizItem} ${right ? styles.quizRight : styles.quizWrong}` : styles.quizItem
              }
            >
              <pre className={styles.quizCode}>
                <code>{item.code}</code>
              </pre>
              {answered ? (
                <div
                  className={styles.quizFeedback}
                  tabIndex={-1}
                  ref={(el) => {
                    if (el && last === item.id && document.activeElement !== el) el.focus();
                  }}
                >
                  <p>
                    <strong>{right ? '✓ Correcto' : '✗ No'}:</strong>{' '}
                    {item.compiles ? 'compila.' : 'no compila.'} <InlineCode text={item.explanation} />
                  </p>
                </div>
              ) : (
                <div className={styles.quizButtons} role="group" aria-label="¿Compila?">
                  <button type="button" onClick={() => answer(item.id, true)}>
                    Compila
                  </button>
                  <button type="button" onClick={() => answer(item.id, false)}>
                    No compila
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>

      <p className="sr-only" aria-live="polite" aria-atomic="true">
        {lastItem && answers[lastItem.id] !== undefined
          ? `${isCorrect(lastItem, answers[lastItem.id]!) ? 'Correcto' : 'Incorrecto'}: ${
              lastItem.compiles ? 'compila' : 'no compila'
            }. ${lastItem.explanation.replaceAll("`", "")}`
          : ''}
      </p>
    </section>
  );
}
