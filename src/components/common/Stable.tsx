import type { ReactNode } from 'react';
import styles from './Stable.module.css';

interface Props<T> {
  /** Todos los estados por los que pasará esta zona (p. ej. una entrada por paso de la traza). */
  all: readonly T[];
  current: T;
  render: (state: T) => ReactNode;
  /** Identifica estados que se pintan igual, para no duplicar copias invisibles. */
  keyOf: (state: T) => string;
  // `| undefined` porque las clases de un CSS Module se tipan como `string | undefined`.
  className?: string | undefined;
}

/**
 * Zona de tamaño estable: reserva el espacio del estado más grande para que lo que hay
 * debajo (p. ej. los botones de un visor) no se mueva al cambiar de paso.
 *
 * Pinta una copia invisible de cada estado distinto en la misma celda de una rejilla y,
 * encima, el estado actual. La celda mide lo que el más grande, y se adapta sola al ancho
 * de la pantalla. Las copias usan `visibility: hidden` + `aria-hidden`: no se ven, no
 * reciben foco ni las lee el lector de pantalla.
 *
 * Importante: `render` no debe incluir regiones `aria-live` ni atributos `id` (se duplicarían).
 */
export function Stable<T>({ all, current, render, keyOf, className }: Props<T>) {
  const seen = new Set<string>();
  const ghosts: { key: string; node: ReactNode }[] = [];
  for (const state of all) {
    const key = keyOf(state);
    if (seen.has(key)) continue;
    seen.add(key);
    ghosts.push({ key, node: render(state) });
  }
  return (
    <div className={className ? `${styles.stable} ${className}` : styles.stable}>
      {ghosts.map((g) => (
        <div key={g.key} className={styles.ghost} aria-hidden="true">
          {g.node}
        </div>
      ))}
      <div className={styles.layer}>{render(current)}</div>
    </div>
  );
}
