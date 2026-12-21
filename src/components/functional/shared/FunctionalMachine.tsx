import type { ReactNode } from 'react';
import styles from './FunctionalMachine.module.css';

export interface MachineSlot {
  readonly label: string;
  /** Valor que entra o sale. `null` = hueco vacío. */
  readonly value: string | null;
  /** Cambia para relanzar la animación de la ficha. */
  readonly animationKey?: string | number;
  /** `negative` resalta un resultado como `false` (borde rojo discontinuo). */
  readonly tone?: 'default' | 'negative';
}

interface Props {
  /** p. ej. `Supplier<T>` */
  interfaceName: string;
  /** p. ej. `T get()` */
  method: string;
  /** Implementación concreta (lambda o referencia a método). */
  implementation: string;
  /** Lo que entra. Lista vacía = no recibe argumentos. */
  inputs: readonly MachineSlot[];
  /** Lo que sale. `null` = devuelve void. */
  output: MachineSlot | null;
  /** Texto cuando no entra nada. */
  emptyInputText?: string;
  /** Texto cuando no sale nada (void). */
  voidText?: string;
  /** Destaca la caja mientras "trabaja". */
  active?: boolean;
  children?: ReactNode;
}

function Slot({ slot }: { slot: MachineSlot }) {
  return (
    <div className={styles.slot}>
      <span className={styles.slotLabel}>{slot.label}</span>
      {slot.value === null ? (
        <span className={styles.slotEmpty}>—</span>
      ) : (
        <span
          className={slot.tone === 'negative' ? `${styles.slotValue} ${styles.slotNegative}` : styles.slotValue}
          key={slot.animationKey}
        >
          {slot.value}
        </span>
      )}
    </div>
  );
}

/**
 * Representación genérica de una interfaz funcional: entra → caja → sale.
 * Pensada para reutilizarse en Supplier, Consumer, Predicate, Function y BinaryOperator.
 */
export function FunctionalMachine({
  interfaceName,
  method,
  implementation,
  inputs,
  output,
  emptyInputText = 'Nada: no recibe argumentos',
  voidText = 'Nada: devuelve void',
  active = false,
  children,
}: Props) {
  return (
    <div className={styles.machine}>
      <section className={`${styles.side} ${styles.inputSide}`} aria-label="Entra">
        <h3 className={styles.sideTitle}>Entra</h3>
        {inputs.length === 0 ? (
          <p className={styles.nothing}>
            <span className={styles.nothingIcon} aria-hidden="true">
              ∅
            </span>
            {emptyInputText}
          </p>
        ) : (
          inputs.map((s) => <Slot key={s.label} slot={s} />)
        )}
      </section>

      <span className={styles.arrow} aria-hidden="true">
        →
      </span>

      <section className={active ? `${styles.box} ${styles.boxActive}` : styles.box} aria-label="Interfaz funcional">
        <p className={styles.boxName}>
          <code>{interfaceName}</code>
        </p>
        <p className={styles.boxMethod}>
          <code>{method}</code>
        </p>
        <p className={styles.boxImpl}>
          <code>{implementation}</code>
        </p>
        {children}
      </section>

      <span className={styles.arrow} aria-hidden="true">
        →
      </span>

      <section className={styles.side} aria-label="Sale">
        <h3 className={styles.sideTitle}>Sale</h3>
        {output ? (
          <Slot slot={output} />
        ) : (
          <p className={styles.nothing}>
            <span className={styles.nothingIcon} aria-hidden="true">
              ∅
            </span>
            {voidText}
          </p>
        )}
      </section>
    </div>
  );
}
