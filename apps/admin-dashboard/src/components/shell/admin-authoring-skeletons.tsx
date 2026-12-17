import styles from "./admin-authoring-skeletons.module.css";
import shapes from "./admin-skeleton-primitives.module.css";
import {
  EditorHeaderSkeleton,
  PageHeaderSkeleton,
  PanelHeading,
  Skeleton
} from "./admin-skeleton-primitives";

export function PageCreateSkeleton() {
  return (
    <>
      <PageHeaderSkeleton region="page-create-header" />
      <div className={styles.formStack}>
        <PageBasicInformationSkeleton />
        <DisclosureSkeleton region="search-metadata-collapsed" />
        <DisclosureSkeleton region="social-sharing-collapsed" />
        <div
          aria-hidden="true"
          className={styles.formActions}
          data-skeleton-region="page-create-actions"
        >
          <Skeleton className={shapes.buttonWide} delay={220} />
        </div>
      </div>
    </>
  );
}

export function PageEditorSkeleton() {
  return (
    <>
      <EditorHeaderSkeleton region="page-editor-header" />
      <div className={styles.editorStack}>
        <section
          aria-hidden="true"
          className={styles.disclosurePanel}
          data-skeleton-region="page-data-disclosure"
        >
          <DisclosureHeading />
          <div className={styles.pageDataForm} data-skeleton-region="page-data-form">
            <PageBasicInformationSkeleton nested />
            <DisclosureSkeleton region="page-search-metadata" />
            <DisclosureSkeleton region="page-social-sharing" />
          </div>
        </section>
        <EditorWorkspaceSkeleton />
      </div>
    </>
  );
}

export function TemplateCreateSkeleton() {
  return (
    <>
      <PageHeaderSkeleton region="template-create-header" />
      <div className={styles.formStack}>
        <TemplateMetadataSkeleton actionRegion="template-create-actions" />
      </div>
    </>
  );
}

export function TemplateEditorSkeleton() {
  return (
    <>
      <PageHeaderSkeleton region="template-editor-header" />
      <div className={styles.editorStack}>
        <TemplateIdentitySkeleton />
        <TemplateMetadataSkeleton />
        <EditorWorkspaceSkeleton />
      </div>
    </>
  );
}

export function BlockEditorSkeleton() {
  return (
    <>
      <PageHeaderSkeleton region="block-editor-header" />
      <div className={styles.editorStack}>
        <BlockIdentitySkeleton />
        <EditorWorkspaceSkeleton />
      </div>
    </>
  );
}

function PageBasicInformationSkeleton({ nested = false }: Readonly<{ nested?: boolean }>) {
  return (
    <section
      aria-hidden="true"
      className={nested ? styles.nestedFormPanel : styles.panel}
      data-skeleton-region="page-basic-information"
    >
      <PanelHeading delay={20} />
      <div className={styles.formPanelBody}>
        <div className={styles.localizedFields} data-skeleton-region="localized-title-slug">
          <LocalizedFieldSkeleton delay={70} />
          <LocalizedFieldSkeleton delay={105} />
        </div>
        <div className={styles.settingsGrid} data-skeleton-region="page-settings">
          {[0, 1, 2, 3].map((index) => (
            <FieldSkeleton delay={150 + index * 25} key={index} />
          ))}
        </div>
      </div>
    </section>
  );
}

function TemplateMetadataSkeleton({ actionRegion }: Readonly<{ actionRegion?: string }>) {
  return (
    <section
      aria-hidden="true"
      className={`${styles.panel} ${styles.templateMetadata}`}
      data-skeleton-region="template-metadata-form"
    >
      <PanelHeading delay={20} />
      <div className={styles.formPanelBody}>
        <div className={styles.localizedFields} data-skeleton-region="template-localized-name">
          <LocalizedFieldSkeleton delay={70} />
          <FieldSkeleton delay={105} />
        </div>
        <div className={styles.richField} data-skeleton-region="template-rich-description">
          <Skeleton className={shapes.lineXs} delay={130} />
          <Skeleton className={styles.richControl} delay={160} />
        </div>
        <div className={styles.templateFooter}>
          <FieldSkeleton delay={185} />
          <div data-skeleton-region={actionRegion}>
            <Skeleton className={shapes.button} delay={220} />
          </div>
        </div>
      </div>
    </section>
  );
}

function TemplateIdentitySkeleton() {
  return (
    <section
      aria-hidden="true"
      className={styles.identityStrip}
      data-skeleton-region="template-identity"
    >
      {[0, 1, 2, 3, 4].map((index) => (
        <div className={styles.identityItem} key={index}>
          <Skeleton className={shapes.lineXs} delay={index * 30} />
          <Skeleton className={shapes.lineMd} delay={50 + index * 30} />
        </div>
      ))}
    </section>
  );
}

function BlockIdentitySkeleton() {
  return (
    <section
      aria-hidden="true"
      className={styles.blockIdentity}
      data-skeleton-region="block-identity-panel"
    >
      <div className={styles.blockIdentityHeading}>
        <Skeleton className={shapes.lineMd} />
        <Skeleton className={shapes.lineSm} delay={40} />
      </div>
      <div className={styles.blockIdentityGrid} data-skeleton-region="block-identity-fields">
        {[0, 1, 2, 3].map((index) => (
          <div className={styles.blockIdentityField} key={index}>
            <Skeleton className={shapes.lineXs} delay={60 + index * 30} />
            <Skeleton className={shapes.lineMd} delay={90 + index * 30} />
          </div>
        ))}
      </div>
    </section>
  );
}

function EditorWorkspaceSkeleton() {
  return (
    <div className={styles.editorWorkspace}>
      <section aria-hidden="true" className={styles.preview}>
        <div className={styles.editorToolbar} data-skeleton-region="editor-toolbar">
          <div className={styles.toolbarIdentity}>
            <Skeleton className={shapes.lineMd} delay={30} />
            <Skeleton className={shapes.lineSm} delay={60} />
          </div>
          <div className={styles.viewportSwitch}>
            {[0, 1, 2, 3, 4].map((index) => (
              <Skeleton className={shapes.iconButton} delay={80 + index * 25} key={index} />
            ))}
          </div>
          <div className={styles.toolbarActions}>
            <Skeleton className={shapes.iconButton} delay={180} />
            <Skeleton className={shapes.iconButton} delay={210} />
          </div>
        </div>
        <div className={styles.previewCanvas} data-skeleton-region="preview-canvas">
          <div className={styles.previewPage}>
            <Skeleton className={styles.previewHero} delay={100} />
            <div className={styles.previewCards}>
              {[0, 1, 2].map((index) => (
                <Skeleton className={styles.previewCard} delay={140 + index * 40} key={index} />
              ))}
            </div>
          </div>
        </div>
      </section>
      <aside aria-hidden="true" className={styles.sidebar} data-skeleton-region="section-inspector">
        <div className={styles.inspectorTabs}>
          {[0, 1, 2].map((index) => (
            <Skeleton className={styles.inspectorTab} delay={40 + index * 30} key={index} />
          ))}
        </div>
        <div className={styles.sideStack}>
          {[0, 1, 2, 3].map((index) => (
            <div className={styles.sideItem} key={index}>
              <Skeleton className={shapes.lineMd} delay={80 + index * 40} />
              <Skeleton className={shapes.control} delay={110 + index * 40} />
            </div>
          ))}
        </div>
      </aside>
    </div>
  );
}

function LocalizedFieldSkeleton({ delay }: Readonly<{ delay: number }>) {
  return (
    <div className={styles.field}>
      <Skeleton className={shapes.lineXs} delay={delay} />
      <div className={styles.localizedControl}>
        <Skeleton className={styles.languageSegment} delay={delay + 25} />
        <Skeleton className={styles.controlFill} delay={delay + 45} />
      </div>
    </div>
  );
}

function FieldSkeleton({ delay }: Readonly<{ delay: number }>) {
  return (
    <div className={styles.field}>
      <Skeleton className={shapes.lineXs} delay={delay} />
      <Skeleton className={shapes.control} delay={delay + 30} />
    </div>
  );
}

function DisclosureSkeleton({ region }: Readonly<{ region: string }>) {
  return (
    <section aria-hidden="true" className={styles.disclosureRow} data-skeleton-region={region}>
      <div>
        <Skeleton className={shapes.lineMd} />
        <Skeleton className={shapes.lineSm} delay={35} />
      </div>
      <Skeleton className={shapes.icon} delay={70} />
    </section>
  );
}

function DisclosureHeading() {
  return (
    <div className={styles.disclosureHeading}>
      <div>
        <Skeleton className={shapes.lineMd} />
        <Skeleton className={shapes.lineSm} delay={35} />
      </div>
      <Skeleton className={shapes.icon} delay={70} />
    </div>
  );
}
