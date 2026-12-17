import { Grid2X2, List, Search, X } from "lucide-react";
import { mediaFileTypeLabelKey } from "../../lib/media-picker";
import { useAdminI18n } from "../../i18n/admin-i18n-provider";
import { TableIconButton } from "../data-table/admin-data-table";
import { Button, Field, FilterSelectInput, TextInput } from "../ui";
import type { MediaListing } from "./use-media-listing";

/** Search, filter and switch layouts without changing the selected folder. */
export function MediaFilters({ listing }: { listing: MediaListing }) {
  const { t } = useAdminI18n();
  const {
    search,
    setSearch,
    fileType,
    setFileType,
    setPage,
    sort,
    setSort,
    filtersApplied,
    clearFilters,
    view,
    changeView
  } = listing;
  return (
    <section className="media-filter-bar" aria-label={t("media.browser.filters")}>
      <div className="media-filter-bar__left">
        <div className="media-search-control">
          <Search aria-hidden="true" size={18} />
          <TextInput
            aria-label={t("media.filters.search")}
            autoComplete="off"
            onChange={(event) => setSearch(event.target.value)}
            placeholder={t("media.filters.searchPlaceholder")}
            type="search"
            value={search}
          />
          {search ? (
            <span className="media-search-clear">
              <TableIconButton
                icon={<X aria-hidden="true" size={16} />}
                label={t("media.browser.clearSearch")}
                onClick={() => setSearch("")}
              />
            </span>
          ) : null}
        </div>
        <Field className="filter-select-field" label={t("media.filters.fileType")}>
          <FilterSelectInput
            onChange={(event) => {
              setFileType(event.target.value);
              setPage(1);
            }}
            value={fileType}
          >
            <option value="">{t("media.filters.allFileTypes")}</option>
            <option value="IMAGE">{t(mediaFileTypeLabelKey("IMAGE"))}</option>
            <option value="VIDEO">{t(mediaFileTypeLabelKey("VIDEO"))}</option>
            <option value="DOCUMENT">{t(mediaFileTypeLabelKey("DOCUMENT"))}</option>
          </FilterSelectInput>
        </Field>
        <Field className="filter-select-field" label={t("media.browser.sort")}>
          <FilterSelectInput
            onChange={(event) => {
              setSort(event.target.value);
              setPage(1);
            }}
            value={sort}
          >
            <option value="updated-desc">{t("media.browser.sort.recent")}</option>
            <option value="updated-asc">{t("media.browser.sort.oldest")}</option>
            <option value="name-asc">{t("media.browser.sort.nameAsc")}</option>
            <option value="name-desc">{t("media.browser.sort.nameDesc")}</option>
          </FilterSelectInput>
        </Field>
      </div>
      <div className="media-filter-bar__right">
        {filtersApplied ? (
          <Button onClick={clearFilters} type="button" variant="secondary">
            {t("media.browser.clearFilters")}
          </Button>
        ) : null}
        <div aria-label={t("media.browser.view")} className="media-view-toggle" role="group">
          <TableIconButton
            aria-pressed={view === "table"}
            icon={<List aria-hidden="true" size={18} />}
            label={t("media.browser.tableView")}
            onClick={() => changeView("table")}
          />
          <TableIconButton
            aria-pressed={view === "grid"}
            icon={<Grid2X2 aria-hidden="true" size={18} />}
            label={t("media.browser.gridView")}
            onClick={() => changeView("grid")}
          />
        </div>
      </div>
    </section>
  );
}
