import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { CalendarDays, ChevronDown, SlidersHorizontal, X } from "lucide-react";
import { catalogApi } from "../services/catalogApi.js";
import { useAppStore } from "../store/appStore.js";
import {
  SORT_OPTIONS,
  isWithinDateRange,
  matchesPriceRange,
  sortEvents,
} from "../utils/filters.js";
import EventGrid from "../components/EventGrid.jsx";
import FilterPanel from "../components/FilterPanel.jsx";
import SearchBar from "../components/SearchBar.jsx";
import CategoryChip from "../components/CategoryChip.jsx";
import Pagination from "../components/Pagination.jsx";
import EmptyState from "../components/EmptyState.jsx";
import { isUpcomingEvent } from "../utils/events.js";

const PAGE_SIZE = 6;

const defaultFilters = {
  category: "all",
  locationId: "all",
  dateRange: "all",
  priceRange: "all",
};

export default function EventsPage() {
  const [params, setParams] = useSearchParams();
  const storeLocation = useAppStore((state) => state.locationId);
  const [events, setEvents] = useState([]);
  const [categories, setCategories] = useState([{ id: "all", name: "Tất cả" }]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadKey, setReloadKey] = useState(0);

  const [query, setQuery] = useState(params.get("q") || "");
  const [filters, setFilters] = useState(() => ({
    ...defaultFilters,
    category: params.get("category") || "all",
    locationId: params.get("location") || storeLocation,
  }));
  const [sort, setSort] = useState("soonest");
  const [page, setPage] = useState(1);
  const [showMobileFilters, setShowMobileFilters] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setLoadError(false);
    Promise.all([catalogApi.listEvents(), catalogApi.listCategories()])
      .then(([eventList, categoryList]) => {
        if (!active) return;
        setEvents(eventList);
        setCategories(categoryList);
      })
      .catch(() => { if (active) setLoadError(true); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [reloadKey]);

  // Khi đổi khu vực ở thanh điều hướng, cập nhật bộ lọc nếu chưa chọn từ URL.
  useEffect(() => {
    if (!params.get("location")) {
      setFilters((current) => ({ ...current, locationId: storeLocation }));
    }
  }, [storeLocation]);

  useEffect(() => {
    setQuery(params.get("q") || "");
    setFilters((current) => ({
      ...current,
      category: params.get("category") || "all",
      locationId: params.get("location") || storeLocation,
    }));
    setPage(1);
  }, [params.get("q"), params.get("category"), params.get("location")]);

  const result = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    let list = events.filter(isUpcomingEvent);

    if (keyword) {
      list = list.filter((event) =>
        [event.name, event.artist, event.venue, event.address, ...(event.tags || [])]
          .join(" ")
          .toLowerCase()
          .includes(keyword),
      );
    }
    if (filters.category !== "all") {
      list = list.filter((event) => event.category === filters.category);
    }
    if (filters.locationId !== "all") {
      list = list.filter((event) => event.locationId === filters.locationId);
    }
    list = list.filter(
      (event) =>
        isWithinDateRange(event, filters.dateRange) &&
        matchesPriceRange(event, filters.priceRange),
    );

    const matchingEvents = sortEvents(list, sort);
    const upcomingEvents = events.filter(isUpcomingEvent);
    const sameLocationEvents = filters.locationId === "all"
      ? []
      : upcomingEvents.filter((event) => event.locationId === filters.locationId);
    const fallbackEvents = sameLocationEvents.length > 0 ? sameLocationEvents : upcomingEvents;
    return {
      events: matchingEvents.length > 0 ? matchingEvents : sortEvents(fallbackEvents, sort),
      showingFallback: matchingEvents.length === 0 && fallbackEvents.length > 0,
    };
  }, [events, query, filters, sort]);

  const totalPages = Math.max(1, Math.ceil(result.events.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);
  const pageItems = result.events.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    setPage(1);
  }, [query, filters, sort]);

  const resetAll = () => {
    setQuery("");
    setFilters(defaultFilters);
    setSort("soonest");
    setParams({});
  };

  const changeCategory = (id) => {
    setFilters((current) => ({ ...current, category: id }));
    const next = new URLSearchParams(params);
    if (id === "all") next.delete("category");
    else next.set("category", id);
    setParams(next, { replace: true });
  };

  const activeFilterCount =
    (filters.locationId !== "all" ? 1 : 0) +
    (filters.dateRange !== "all" ? 1 : 0) +
    (filters.priceRange !== "all" ? 1 : 0);

  return (
    <div className="events-page container-page py-8 sm:py-10">
      <div className="events-page__heading mb-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.16em] text-accent">Khám phá</p>
        <h1 className="mt-1.5 font-display text-2xl font-extrabold text-ink-900 sm:text-[30px]">
          Sự kiện âm nhạc
        </h1>
        <p className="mt-2 text-[13px] text-muted">
          Tìm đêm nhạc phù hợp với thành phố, thời gian và ngân sách của bạn.
        </p>
      </div>

      <SearchBar value={query} onChange={setQuery} onSubmit={setQuery} className="max-w-3xl" />

      <div className="no-scrollbar -mx-5 mt-4 flex gap-1.5 overflow-x-auto px-5 pb-1 sm:mx-0 sm:px-0">
        {categories.map((category) => (
          <CategoryChip
            key={category.id}
            active={filters.category === category.id}
            onClick={() => changeCategory(category.id)}
          >
            {category.name}
          </CategoryChip>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[248px_minmax(0,1fr)]">
        {/* Bộ lọc cố định trên desktop */}
        <FilterPanel
          filters={filters}
          onChange={setFilters}
          onReset={resetAll}
          className="hidden self-start lg:block"
        />

        <div className="min-w-0">
          {/* Bộ lọc gập trên tablet / mobile */}
          <div className="mb-4 lg:hidden">
            <button
              type="button"
              onClick={() => setShowMobileFilters((value) => !value)}
              className="btn btn-secondary btn-block"
              aria-expanded={showMobileFilters}
            >
              <SlidersHorizontal size={15} />
              Bộ lọc
              {activeFilterCount > 0 && (
                <span className="ml-1 grid h-5 w-5 place-items-center rounded-full bg-accent text-[11px] text-white">
                  {activeFilterCount}
                </span>
              )}
              <ChevronDown size={14} className={`ml-auto ${showMobileFilters ? "rotate-180" : ""}`} />
            </button>
            {showMobileFilters && (
              <div className="mt-2">
                <FilterPanel filters={filters} onChange={setFilters} onReset={resetAll} />
              </div>
            )}
          </div>

          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-[13px] text-muted" aria-live="polite">
              {loading ? "Đang tìm sự kiện..." : (
                <>
                  <strong className="text-ink-900">{result.events.length}</strong> sự kiện
                  {result.showingFallback
                    ? <span className="ml-2 text-muted">Đang gợi ý các sự kiện sắp diễn ra vì bộ lọc chưa có kết quả.</span>
                    : query && <> cho “{query}”</>}
                </>
              )}
            </p>
            <label className="flex items-center gap-2 text-[12px] text-muted">
              Sắp xếp
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
                className="select h-9 w-auto py-0 text-[12px]"
                aria-label="Sắp xếp sự kiện"
              >
                {SORT_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {loadError ? (
            <EmptyState
              icon={CalendarDays}
              title="Không tải được danh sách sự kiện"
              description="Kiểm tra kết nối rồi thử tải lại catalog."
              actionLabel="Thử lại"
              onAction={() => setReloadKey((key) => key + 1)}
            />
          ) : loading || result.events.length > 0 ? (
            <EventGrid events={pageItems} loading={loading} />
          ) : null}

          {!loading && totalPages > 1 && (
            <div className="mt-7">
              <Pagination page={currentPage} totalPages={totalPages} onChange={setPage} />
            </div>
          )}
        </div>
      </div>

      <p className="mt-10 border-t border-line pt-4 text-[11px] text-muted-2">
        Giá vé và lịch diễn được cập nhật trực tiếp từ danh mục SoundPass.
      </p>
    </div>
  );
}
