import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Search as SearchIcon,
  SlidersHorizontal,
  FileAudio,
  Clock,
  Gauge,
  UserRound,
  Library,
  Download,
  RotateCcw,
  UploadCloud,
  Sparkles
} from "lucide-react";
import api from "../api/api";
import WaveformPlayer from "../components/WaveformPlayer";
import TagSelector from "../components/TagSelector";
import TagList from "../components/TagList";
import AssetDescriptors from "../components/AssetDescriptors";
import { downloadAsset } from "../utils/downloadAsset";

const PITCH_CLASSES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"];

const KEY_OPTIONS = PITCH_CLASSES.flatMap((tonic) => [
  { value: `${tonic}:major`, label: `${tonic} major` },
  { value: `${tonic}:minor`, label: `${tonic} minor` }
]);

const MODES = [
  { id: "R1", label: "R1", detail: "Acoustic only (VGGish)" },
  { id: "R2", label: "R2", detail: "+ contextual tags" },
  { id: "R3", label: "R3", detail: "+ tempo" },
  { id: "R4", label: "R4", detail: "+ musical key (full hybrid)" }
];

const SIGNALS = {
  vggish: { label: "Acoustic", color: "#00ff41" },
  context: { label: "Tags", color: "#a78bfa" },
  tempo: { label: "Tempo", color: "#4a8eff" },
  key: { label: "Key", color: "#f472b6" }
};

const EMPTY_FILTERS = {
  query: "",
  minDuration: "",
  maxDuration: "",
  bpmMin: "",
  bpmMax: "",
  key: "",
  tags: []
};

function similarityLabel(score) {
  const percentage = score * 100;

  if (percentage >= 90) return "Very Similar";
  if (percentage >= 80) return "Similar";
  if (percentage >= 70) return "Related";

  return "Weak Match";
}

function buildParams(filters) {
  const params = new URLSearchParams();

  if (filters.query.trim()) params.append("query", filters.query.trim());
  if (filters.minDuration !== "") params.append("minDuration", filters.minDuration);
  if (filters.maxDuration !== "") params.append("maxDuration", filters.maxDuration);
  if (filters.bpmMin !== "") params.append("bpmMin", filters.bpmMin);
  if (filters.bpmMax !== "") params.append("bpmMax", filters.bpmMax);
  if (filters.key) params.append("key", filters.key);
  // OR within a category, AND between categories (handled by the API).
  if (filters.tags.length > 0) params.append("tags", filters.tags.join(","));

  return params;
}

// Human-readable list of the active filters, shown after each search.
function describeFilters(filters) {
  const parts = [];

  if (filters.query.trim()) parts.push(`title "${filters.query.trim()}"`);
  if (filters.minDuration !== "" || filters.maxDuration !== "") {
    parts.push(`${filters.minDuration || 0}-${filters.maxDuration || "∞"} s`);
  }
  if (filters.bpmMin !== "" || filters.bpmMax !== "") {
    parts.push(`${filters.bpmMin || "any"}-${filters.bpmMax || "any"} BPM`);
  }
  if (filters.key) parts.push(filters.key.replace(":", " "));
  if (filters.tags.length > 0) parts.push(`${filters.tags.length} tag filter(s)`);

  return parts.length > 0 ? parts.join(" · ") : "no filters";
}

function ScoreBreakdown({ result, signals }) {
  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 mt-3" data-testid="score-breakdown">
      {signals.map((signal) => {
        const value = result.components[signal];
        const weight = result.weightsUsed[signal];
        const available = value !== null && value !== undefined;

        return (
          <div key={signal} data-signal={signal} data-available={available}>
            <div className="flex items-baseline justify-between gap-2">
              <span className="cyber-label">{SIGNALS[signal].label}</span>
              <span className="font-mono text-[10px] text-on-surface-variant">
                {available ? `${Math.round(value * 100)}%` : "n/a"}
              </span>
            </div>
            <div className="score-bar mt-1" style={{ "--chip": SIGNALS[signal].color }}>
              <span style={{ width: available ? `${Math.round(value * 100)}%` : "0%" }} />
            </div>
            <p className="font-mono text-[9px] text-on-surface-variant mt-1">
              {available ? `weight ${Math.round(weight * 100)}%` : "missing, not counted"}
            </p>
          </div>
        );
      })}
    </div>
  );
}

function AssetRow({ asset }) {
  return (
    <article
      className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 items-center hover:bg-brand-surface-high/40 transition-colors"
    >
      <div className="lg:col-span-4 flex items-start gap-3 min-w-0">
        <div className="w-10 h-10 bg-brand-dark border border-outline-variant rounded-lg flex items-center justify-center shrink-0">
          <FileAudio className="w-5 h-5 text-brand-green" />
        </div>

        <div className="min-w-0 space-y-2">
          <div>
            <h2 className="text-lg font-bold text-white truncate">{asset.title}</h2>
            <p className="font-mono text-[10px] text-on-surface-variant">{asset.stringSku}</p>
          </div>

          <AssetDescriptors descriptor={asset.descriptor} compact />
          <TagList tags={asset.tags} />

          <button
            type="button"
            onClick={() => downloadAsset(asset)}
            className="inline-flex items-center gap-1.5 text-[10px] font-mono text-brand-cyan hover:text-brand-green transition-colors"
          >
            <Download className="w-3 h-3" />
            DOWNLOAD
          </button>
        </div>
      </div>

      <div className="lg:col-span-3 space-y-2">
        <WaveformPlayer assetId={asset.sampleId} duration={asset.duration} />
      </div>

      <div className="lg:col-span-2 flex items-center gap-2 min-w-0">
        <UserRound className="w-4 h-4 text-brand-cyan shrink-0" />
        <div className="min-w-0">
          <p className="text-xs text-white truncate">
            {asset.user?.email || "Unknown contributor"}
          </p>
          <p className="font-mono text-[9px] text-on-surface-variant">
            {asset.user?.userRole || "CONTRIBUTOR"}
          </p>
        </div>
      </div>

      <div className="lg:col-span-2 grid grid-cols-2 gap-2 text-xs">
        <div className="bg-brand-dark border border-outline-variant rounded p-2">
          <Clock className="w-3.5 h-3.5 text-brand-green mb-1" />
          <span>{Number(asset.duration).toFixed(1)}s</span>
        </div>
        <div className="bg-brand-dark border border-outline-variant rounded p-2">
          <Gauge className="w-3.5 h-3.5 text-brand-green mb-1" />
          <span>{asset.sampleRate} Hz</span>
        </div>
      </div>

      <div className="lg:col-span-1 lg:text-right font-mono text-[10px] text-on-surface-variant">
        {asset.licenseType}
      </div>
    </article>
  );
}

const inputClass =
  "w-full bg-brand-dark border border-outline-variant rounded-lg px-3 py-3 text-white outline-none focus:border-brand-green";

function Search() {
  const [activeTab, setActiveTab] = useState("catalogue");

  // ---------------- Catalogue ----------------
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [showTagFilters, setShowTagFilters] = useState(false);
  const [assets, setAssets] = useState([]);
  const [searching, setSearching] = useState(false);
  const [summary, setSummary] = useState("");
  const [message, setMessage] = useState("");
  const requestId = useRef(0);

  // ---------------- AI similarity ----------------
  const [library, setLibrary] = useState([]);
  const [libraryFilter, setLibraryFilter] = useState("");
  const [sourceType, setSourceType] = useState("library");
  const [selectedSourceAsset, setSelectedSourceAsset] = useState(null);
  const [queryFile, setQueryFile] = useState(null);
  const [queryTags, setQueryTags] = useState([]);
  const [mode, setMode] = useState("R4");
  const [topK, setTopK] = useState(10);
  const [ranking, setRanking] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiMessage, setAiMessage] = useState("");

  // Every search shows a result count and the filters used, so a search
  // that returns the same assets is still visibly confirmed.
  async function runSearch(nextFilters) {
    const id = ++requestId.current;
    setSearching(true);
    setMessage("");

    try {
      const params = buildParams(nextFilters);
      const response = await api.get(`/assets/search?${params.toString()}`);

      if (id !== requestId.current) return;

      const found = response.data.assets;
      setAssets(found);
      setSummary(
        `${found.length} result${found.length === 1 ? "" : "s"} · ${describeFilters(nextFilters)}`
      );

      if (found.length === 0) {
        setMessage("No matching community assets found. Try removing a filter.");
      }
    } catch (err) {
      if (id !== requestId.current) return;
      setMessage(err.response?.data?.message || "Search failed. Check the filter values.");
      setSummary("");
    } finally {
      if (id === requestId.current) setSearching(false);
    }
  }

  useEffect(() => {
    let active = true;

    // Initial catalogue and the source list for AI similarity.
    // (Loaded separately so filtering the catalogue never empties the
    // similarity source picker.)
    api
      .get("/assets/search")
      .then((response) => {
        if (!active) return;
        setAssets(response.data.assets);
        setLibrary(response.data.assets);
        setSummary(`${response.data.assets.length} results · no filters`);
        if (response.data.assets.length === 0) {
          setMessage("No community assets available yet.");
        }
      })
      .catch((err) => {
        if (active) setMessage(err.response?.data?.message || "Failed to load catalogue.");
      });

    return () => {
      active = false;
    };
  }, []);

  function updateFilter(name, value) {
    setFilters((current) => ({ ...current, [name]: value }));
  }

  function handleSearch(event) {
    event.preventDefault();
    runSearch(filters);
  }

  // Chips and the key menu apply immediately.
  function changeTags(tags) {
    const next = { ...filters, tags };
    setFilters(next);
    runSearch(next);
  }

  function changeKey(key) {
    const next = { ...filters, key };
    setFilters(next);
    runSearch(next);
  }

  function resetFilters() {
    setFilters(EMPTY_FILTERS);
    runSearch(EMPTY_FILTERS);
  }

  // ---------------- AI similarity ----------------

  async function findSimilarSounds() {
    setAiMessage("");

    if (sourceType === "library" && !selectedSourceAsset) {
      setAiMessage("Select a source asset first.");
      return;
    }

    if (sourceType === "upload" && !queryFile) {
      setAiMessage("Choose a WAV, MP3 or FLAC recording first.");
      return;
    }

    setAiLoading(true);

    try {
      let response;

      if (sourceType === "library") {
        response = await api.get(`/assets/${selectedSourceAsset.sampleId}/similar`, {
          params: { mode, topK }
        });
      } else {
        const form = new FormData();
        form.append("mode", mode);
        form.append("topK", String(topK));
        form.append("tags", JSON.stringify(queryTags));
        form.append("audio", queryFile);
        response = await api.post("/assets/similar/upload", form);
      }

      setRanking(response.data);

      if (response.data.results.length === 0) {
        setAiMessage("No other assets with an embedding are available yet.");
      }
    } catch (err) {
      setRanking(null);
      setAiMessage(err.response?.data?.message || "Failed to calculate AI similarity.");
    } finally {
      setAiLoading(false);
    }
  }

  const visibleLibrary = library.filter((asset) =>
    asset.title.toLowerCase().includes(libraryFilter.trim().toLowerCase())
  );

  const queryInfo = ranking?.source || ranking?.query;
  const activeFilterCount =
    filters.tags.length +
    (filters.key ? 1 : 0) +
    (filters.bpmMin !== "" || filters.bpmMax !== "" ? 1 : 0) +
    (filters.minDuration !== "" || filters.maxDuration !== "" ? 1 : 0) +
    (filters.query.trim() ? 1 : 0);

  return (
    <div className="space-y-6">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-2 font-mono text-xs text-on-surface-variant hover:text-brand-green"
      >
        <ArrowLeft className="w-4 h-4" />
        BACK TO WORKSPACE
      </Link>

      <section className="bg-brand-surface border border-outline-variant rounded-xl p-6 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest mb-2">
            Community Discovery
          </p>

          <h1 className="text-3xl font-bold text-white">Search Shared Audio Assets</h1>

          <p className="text-sm text-on-surface-variant mt-2 max-w-2xl">
            Filter the catalogue by title, duration, tempo, key and contextual tags,
            or find related sounds with AI similarity and hybrid ranking.
          </p>
        </div>

        <div className="bg-brand-dark border border-outline-variant rounded-xl p-4 min-w-44">
          <p className="font-mono text-[10px] text-on-surface-variant uppercase">
            Results Loaded
          </p>
          <p className="text-3xl font-bold text-brand-green" data-testid="result-count">
            {activeTab === "catalogue" ? assets.length : ranking?.results.length ?? 0}
          </p>
        </div>
      </section>

      <section className="flex gap-2" role="tablist">
        {[
          ["catalogue", "CATALOGUE"],
          ["ai", "AI SIMILARITY"]
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={activeTab === id}
            onClick={() => setActiveTab(id)}
            className={`px-4 py-2 rounded-lg font-mono text-xs ${activeTab === id
              ? "bg-brand-green text-brand-dark"
              : "bg-brand-dark border border-outline-variant text-white"
              }`}
          >
            {label}
          </button>
        ))}
      </section>

      {activeTab === "catalogue" && (
        <>
          <form
            onSubmit={handleSearch}
            className="bg-brand-surface border border-outline-variant rounded-xl p-5 space-y-4"
            data-testid="catalogue-form"
          >
            <div className="grid grid-cols-2 lg:grid-cols-12 gap-3 items-end">
              <div className="col-span-2 lg:col-span-4">
                <label htmlFor="search-query" className="cyber-label block mb-2">
                  Title Query
                </label>
                <div className="relative">
                  <SearchIcon className="absolute left-3 top-3.5 w-4 h-4 text-on-surface-variant" />
                  <input
                    id="search-query"
                    className={`${inputClass} pl-10`}
                    type="text"
                    value={filters.query}
                    onChange={(event) => updateFilter("query", event.target.value)}
                    placeholder="vocal, kick, birkin, drone..."
                  />
                </div>
              </div>

              <div className="lg:col-span-1">
                <label htmlFor="search-min-sec" className="cyber-label block mb-2">Min s</label>
                <input id="search-min-sec" className={inputClass} type="number" min="0" step="0.1"
                  value={filters.minDuration}
                  onChange={(event) => updateFilter("minDuration", event.target.value)} />
              </div>

              <div className="lg:col-span-1">
                <label htmlFor="search-max-sec" className="cyber-label block mb-2">Max s</label>
                <input id="search-max-sec" className={inputClass} type="number" min="0" step="0.1"
                  value={filters.maxDuration}
                  onChange={(event) => updateFilter("maxDuration", event.target.value)} />
              </div>

              <div className="lg:col-span-1">
                <label htmlFor="search-bpm-min" className="cyber-label block mb-2">BPM from</label>
                <input id="search-bpm-min" className={inputClass} type="number" min="1" max="400"
                  value={filters.bpmMin}
                  onChange={(event) => updateFilter("bpmMin", event.target.value)} />
              </div>

              <div className="lg:col-span-1">
                <label htmlFor="search-bpm-max" className="cyber-label block mb-2">BPM to</label>
                <input id="search-bpm-max" className={inputClass} type="number" min="1" max="400"
                  value={filters.bpmMax}
                  onChange={(event) => updateFilter("bpmMax", event.target.value)} />
              </div>

              <div className="col-span-2 lg:col-span-2">
                <label htmlFor="search-key" className="cyber-label block mb-2">Key</label>
                <select
                  id="search-key"
                  className={inputClass}
                  value={filters.key}
                  onChange={(event) => changeKey(event.target.value)}
                >
                  <option value="">Any key</option>
                  {KEY_OPTIONS.map((option) => (
                    <option key={option.value} value={option.value}>{option.label}</option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={searching}
                data-testid="search-submit"
                className="col-span-2 lg:col-span-2 bg-brand-green text-brand-dark font-mono text-xs font-bold tracking-widest px-5 py-3 rounded-lg hover:bg-brand-green/90 inline-flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-wait"
              >
                <SlidersHorizontal className="w-4 h-4" />
                {searching ? "SEARCHING..." : "SEARCH"}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 border-t border-outline-variant pt-4">
              <button
                type="button"
                onClick={() => setShowTagFilters((open) => !open)}
                aria-expanded={showTagFilters}
                className="cyber-label hover:text-brand-green"
              >
                {showTagFilters ? "Hide tag filters" : "Filter by tags"}
                {filters.tags.length > 0 && ` (${filters.tags.length})`}
              </button>

              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetFilters}
                  className="cyber-label inline-flex items-center gap-1 hover:text-red-400"
                >
                  <RotateCcw className="w-3 h-3" />
                  Reset filters
                </button>
              )}

              <p
                className="font-mono text-[11px] text-on-surface-variant ml-auto"
                aria-live="polite"
                data-testid="search-summary"
              >
                {searching ? "Searching..." : summary}
              </p>
            </div>

            {showTagFilters && (
              <div>
                <p className="text-xs text-on-surface-variant mb-3">
                  Results match any selected tag within a category and all selected
                  categories. Tag, key and BPM filters only use reliable estimates.
                </p>
                <TagSelector
                  value={filters.tags}
                  onChange={changeTags}
                  limit={false}
                  idPrefix="filter-tags"
                />
              </div>
            )}
          </form>

          {message && (
            <div className="bg-brand-dark border border-outline-variant rounded-lg p-3 font-mono text-xs text-on-surface-variant">
              {message}
            </div>
          )}

          {assets.length === 0 ? (
            <section className="bg-brand-surface border border-outline-variant rounded-xl p-10 text-center">
              <Library className="w-10 h-10 text-brand-green mx-auto mb-4" />
              <h2 className="text-white font-bold mb-2">No search results loaded</h2>
              <p className="text-sm text-on-surface-variant">
                Change the filters above to browse the shared catalogue.
              </p>
            </section>
          ) : (
            <section
              className={`bg-brand-surface border border-outline-variant rounded-xl overflow-hidden transition-opacity ${searching ? "opacity-60" : ""}`}
              data-testid="catalogue-results"
            >
              <div className="hidden lg:grid grid-cols-12 px-4 py-3 border-b border-outline-variant bg-brand-dark/50 font-mono text-[10px] text-on-surface-variant uppercase tracking-widest">
                <span className="col-span-4">Asset</span>
                <span className="col-span-3">Audition</span>
                <span className="col-span-2">Contributor</span>
                <span className="col-span-2">Technical</span>
                <span className="col-span-1 text-right">License</span>
              </div>

              <div className="divide-y divide-outline-variant">
                {assets.map((asset) => (
                  <AssetRow key={asset.sampleId} asset={asset} />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {activeTab === "ai" && (
        <section className="bg-brand-surface border border-outline-variant rounded-xl p-5 space-y-6">
          <div>
            <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest">
              AI Similarity Search
            </p>
            <h2 className="text-xl font-bold text-white mt-1">Find related sounds</h2>
            <p className="text-sm text-on-surface-variant mt-2 max-w-3xl">
              R1 ranks by VGGish acoustic similarity only. R2-R4 add contextual tags,
              tempo and musical key. A signal that is missing for either sound is left
              out instead of counting as zero.
            </p>
          </div>

          <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Query source">
            {[
              ["library", "FROM LIBRARY"],
              ["upload", "UPLOAD A RECORDING"]
            ].map(([id, label]) => (
              <button
                key={id}
                type="button"
                role="radio"
                aria-checked={sourceType === id}
                aria-pressed={sourceType === id}
                data-kind="mode"
                className="cyber-chip"
                onClick={() => {
                  setSourceType(id);
                  setRanking(null);
                  setAiMessage("");
                }}
              >
                {label}
              </button>
            ))}
          </div>

          {sourceType === "library" ? (
            <div className="space-y-3">
              <input
                className={`${inputClass} max-w-md`}
                type="text"
                value={libraryFilter}
                onChange={(event) => setLibraryFilter(event.target.value)}
                placeholder="Filter source list by title..."
                aria-label="Filter source list"
              />

              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3 max-h-96 overflow-y-auto pr-1" data-testid="source-list">
                {visibleLibrary.map((asset) => (
                  <button
                    key={asset.sampleId}
                    type="button"
                    onClick={() => {
                      setSelectedSourceAsset(asset);
                      setRanking(null);
                    }}
                    aria-pressed={selectedSourceAsset?.sampleId === asset.sampleId}
                    className={`text-left bg-brand-dark border rounded-lg p-4 transition-colors space-y-2 ${selectedSourceAsset?.sampleId === asset.sampleId
                      ? "border-brand-green"
                      : "border-outline-variant hover:border-brand-green/50"
                      }`}
                  >
                    <p className="text-white font-bold">{asset.title}</p>
                    <p className="font-mono text-[10px] text-brand-cyan">
                      {asset.embedding ? "AI READY" : "NO EMBEDDING"}
                    </p>
                    <AssetDescriptors descriptor={asset.descriptor} compact />
                    <TagList tags={asset.tags} />
                  </button>
                ))}

                {visibleLibrary.length === 0 && (
                  <p className="font-mono text-xs text-on-surface-variant">No assets match.</p>
                )}
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              <label className="block border border-dashed border-brand-green/40 bg-brand-dark/60 rounded-xl p-6 cursor-pointer hover:border-brand-green transition-colors max-w-xl">
                <input
                  className="hidden"
                  type="file"
                  accept=".mp3,.wav,.flac"
                  data-testid="query-file"
                  onChange={(event) => {
                    setQueryFile(event.target.files[0] || null);
                    setRanking(null);
                  }}
                />
                <div className="flex items-center gap-3">
                  <UploadCloud className="w-7 h-7 text-brand-green shrink-0" />
                  <div>
                    <p className="text-white font-semibold">
                      {queryFile ? queryFile.name : "Choose a reference recording"}
                    </p>
                    <p className="text-xs text-on-surface-variant font-mono mt-1">
                      Analysed for this search only, never added to the library
                    </p>
                  </div>
                </div>
              </label>

              <div>
                <p className="cyber-label mb-1">Describe your recording (optional, used by R2-R4)</p>
                <TagSelector value={queryTags} onChange={setQueryTags} idPrefix="query-tags" />
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-end gap-6 border-t border-outline-variant pt-5">
            <div>
              <p className="cyber-label mb-2">Ranking mode</p>
              <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Ranking mode">
                {MODES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    role="radio"
                    aria-checked={mode === item.id}
                    aria-pressed={mode === item.id}
                    data-kind="mode"
                    data-mode={item.id}
                    className="cyber-chip"
                    title={item.detail}
                    onClick={() => setMode(item.id)}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <p className="font-mono text-[10px] text-on-surface-variant mt-2">
                {MODES.find((item) => item.id === mode).detail}
              </p>
            </div>

            <div>
              <label htmlFor="topk" className="cyber-label block mb-2">Results</label>
              <select
                id="topk"
                className="bg-brand-dark border border-outline-variant rounded-lg px-3 py-2 text-white"
                value={topK}
                onChange={(event) => setTopK(Number(event.target.value))}
              >
                {[5, 10, 20].map((value) => (
                  <option key={value} value={value}>Top {value}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={findSimilarSounds}
              disabled={aiLoading}
              className="bg-brand-green text-brand-dark font-mono text-xs font-bold tracking-widest px-5 py-3 rounded-lg inline-flex items-center gap-2 disabled:opacity-60 disabled:cursor-wait"
            >
              <Sparkles className="w-4 h-4" />
              {aiLoading ? "ANALYZING..." : "FIND SIMILAR SOUNDS"}
            </button>

            {sourceType === "library" && selectedSourceAsset && (
              <p className="font-mono text-[11px] text-on-surface-variant">
                Source: <span className="text-white">{selectedSourceAsset.title}</span>
              </p>
            )}
          </div>

          {aiMessage && (
            <div className="bg-brand-dark border border-outline-variant rounded-lg p-3 font-mono text-xs text-on-surface-variant" aria-live="polite">
              {aiMessage}
            </div>
          )}

          {ranking && ranking.results.length > 0 && (
            <section data-testid="ai-results">
              <div className="flex flex-wrap items-end justify-between gap-3 mb-4">
                <div>
                  <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest">
                    AI Results · {ranking.mode} · {ranking.candidateCount} candidates
                  </p>
                  <h2 className="text-white font-bold">
                    Top {ranking.results.length} similar sounds
                  </h2>
                  <p className="font-mono text-[10px] text-on-surface-variant mt-1">
                    Acoustic scores are scaled within this search (closest = 100%) before
                    they are combined with tags, tempo and key.
                  </p>
                </div>

                {queryInfo && (
                  <div className="flex flex-wrap items-center gap-2" data-testid="query-info">
                    <span className="cyber-label">Query</span>
                    <AssetDescriptors descriptor={queryInfo.descriptor} compact />
                    {Array.isArray(queryInfo.tags) && queryInfo.tags.length > 0 && (
                      <span className="font-mono text-[10px] text-on-surface-variant">
                        {queryInfo.tags.length} tag(s)
                      </span>
                    )}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                {ranking.results.map((result, index) => (
                  <div
                    key={result.asset.sampleId}
                    className="bg-brand-dark border border-outline-variant rounded-lg p-4"
                    data-testid="ai-result"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-4 mb-3">
                      <div className="space-y-2 min-w-0">
                        <p className="text-white font-bold">
                          #{index + 1} {result.asset.title}
                        </p>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[10px] text-brand-green border border-brand-green/30 bg-brand-green/5 px-2 py-1 rounded">
                            {similarityLabel(result.acousticScore)}
                          </span>
                          <span className="font-mono text-[10px] text-brand-cyan" data-testid="final-score">
                            {ranking.mode} match {(result.score * 100).toFixed(1)}%
                          </span>
                          <span className="font-mono text-[10px] text-on-surface-variant" title="Raw VGGish cosine similarity">
                            cosine {result.acousticScore.toFixed(3)}
                          </span>
                        </div>

                        <AssetDescriptors descriptor={result.asset.descriptor} compact />
                        <TagList tags={result.asset.tags} />
                      </div>

                      <button
                        type="button"
                        onClick={() => downloadAsset(result.asset)}
                        className="shrink-0 text-xs font-mono border border-outline-variant px-3 py-2 rounded-lg hover:border-brand-green"
                      >
                        DOWNLOAD
                      </button>
                    </div>

                    <ScoreBreakdown result={result} signals={ranking.signals} />

                    <div className="w-full mt-3">
                      <WaveformPlayer assetId={result.asset.sampleId} duration={result.asset.duration} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </section>
      )}
    </div>
  );
}

export default Search;
