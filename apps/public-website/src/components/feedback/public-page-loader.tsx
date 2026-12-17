import type { AnimationEventHandler, CSSProperties, Ref } from "react";

import { PUBLIC_PAGE_LOADER_EXIT_DURATION_MS } from "./public-page-loader-motion";
import styles from "./public-page-loader.module.css";

export type PublicPageLoaderPhase = "exiting" | "hidden" | "loading";

type PublicPageLoaderProps = Readonly<{
  initial?: boolean;
  onExitAnimationEnd?: (event: Readonly<{ animationName: string; pseudoElement: string }>) => void;
  phase?: PublicPageLoaderPhase;
  rootRef?: Ref<HTMLDivElement>;
}>;

const loaderStripOrders = [0, 9, 1, 8, 2, 7, 3, 6, 4, 5] as const;

export function PublicPageLoader({
  initial = false,
  onExitAnimationEnd,
  phase = "loading",
  rootRef
}: PublicPageLoaderProps) {
  const handleAnimationEnd: AnimationEventHandler<HTMLDivElement> = (event) => {
    if ((initial || phase === "exiting") && event.currentTarget === event.target) {
      onExitAnimationEnd?.({
        animationName: event.animationName,
        pseudoElement: event.pseudoElement
      });
    }
  };

  return (
    <div
      aria-busy={phase === "loading"}
      aria-hidden={phase === "loading" ? undefined : true}
      aria-live="polite"
      className={styles.page}
      data-loader-initial={initial || undefined}
      data-loader-phase={phase}
      data-public-page-loader
      onAnimationEnd={handleAnimationEnd}
      ref={rootRef}
      role="status"
      style={
        phase === "exiting"
          ? ({
              "--loader-exit-duration": `${PUBLIC_PAGE_LOADER_EXIT_DURATION_MS}ms`
            } as CSSProperties)
          : undefined
      }
    >
      <div aria-hidden="true" className={styles.stairs}>
        {loaderStripOrders.map((order, index) => (
          <span
            className={styles.stair}
            data-loader-stair="true"
            key={index}
            style={{ "--loader-strip-order": order } as CSSProperties}
          />
        ))}
      </div>

      <section className={styles.content}>
        <div aria-hidden="true" className={styles.visual}>
          <span className={`${styles.orbit} ${styles.orbitOuter}`} />
          <span className={`${styles.orbit} ${styles.orbitInner}`} />
          <span className={styles.logoFrame}>
            <img
              alt=""
              className={styles.logo}
              fetchPriority="low"
              height={76}
              src="/brand/taskedin-favicon.png"
              width={76}
            />
          </span>
        </div>

        <div className={styles.copy}>
          <div className={styles.english} lang="en">
            <strong>Your workspace is almost ready.</strong>
          </div>
          <div className={styles.arabic} dir="rtl" lang="ar">
            <strong>لحظات قليلة ويصبح كل شيء جاهزًا.</strong>
          </div>
        </div>

        <div aria-hidden="true" className={styles.progress}>
          <span />
          <span />
          <span />
        </div>
      </section>
    </div>
  );
}
