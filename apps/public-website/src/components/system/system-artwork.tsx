import styles from "./system-artwork.module.css";

function SignalPath({ side }: { side: "start" | "end" }) {
  return (
    <svg viewBox="0 0 520 440" fill="none" className={styles[side]} focusable="false">
      {Array.from({ length: 6 }, (_, i) => (
        <path
          key={i}
          d="M-40 380H65Q110 380 142 348L339 151Q371 119 416 119H555"
          transform={"translate(" + -i * 12 + "," + -i * 22 + ")"}
        />
      ))}
      <path d="M-40 380H65Q110 380 142 348L339 151Q371 119 416 119H555" className={styles.pulse} />
      <path
        d="M-40 380H65Q110 380 142 348L339 151Q371 119 416 119H555"
        transform="translate(-36,-66)"
        className={styles.pulse}
      />
      <g className={styles.nodes}>
        <rect x="125" y="331" width="34" height="34" rx="10" transform="rotate(-45,142,348)" />
        <path d="m134 348 5 5 10-11" />
        <circle cx="303" cy="85" r="10" />
        <circle cx="303" cy="85" r="3" fill="currentColor" />
      </g>
    </svg>
  );
}

export function SystemArtwork() {
  return (
    <div className={styles.artwork} aria-hidden>
      <SignalPath side="start" />
      <SignalPath side="end" />
    </div>
  );
}
