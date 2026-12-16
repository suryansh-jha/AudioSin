import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import WaveformPlayer from "../components/WaveformPlayer";
import TagSelector from "../components/TagSelector";
import TagList from "../components/TagList";
import {
  ArrowLeft,
  Search as SearchIcon,
  SlidersHorizontal,
  FileAudio,
  Clock,
  Gauge,
  UserRound,
  Library,
  Download
} from "lucide-react";
import api from "../api/api";
import { downloadAsset } from "../utils/downloadAsset";

function similarityLabel(score) {
  const percentage = score * 100;

  if (percentage >= 90) return "Very Similar";
  if (percentage >= 80) return "Similar";
  if (percentage >= 70) return "Related";

  return "Weak Match";
}

function Search() {
  const [query, setQuery] = useState("");
  const [minDuration, setMinDuration] = useState("");
  const [maxDuration, setMaxDuration] = useState("");
  const [filterTags, setFilterTags] = useState([]);
  const [showTagFilters, setShowTagFilters] = useState(false);
  const [assets, setAssets] = useState([]);
  const [message, setMessage] = useState("");

  const [activeTab, setActiveTab] = useState("catalogue");
  const [selectedSourceAsset, setSelectedSourceAsset] = useState(null);
  const [similarResults, setSimilarResults] = useState([]);
  const [aiLoading, setAiLoading] = useState(false);

  async function findSimilarSounds() {
    if (!selectedSourceAsset) {
      setMessage("Select a source asset first.");
      return;
    }

    try {
      setAiLoading(true);
      setMessage("");

      const response = await api.get(
        `/assets/${selectedSourceAsset.sampleId}/similar`
      );

      setSimilarResults(response.data.results.slice(0, 3));
    } catch (err) {
      setMessage(
        err.response?.data?.message ||
        "Failed to calculate AI similarity."
      );
    } finally {
      setAiLoading(false);
    }
  }

  async function loadCatalogue() {
    setMessage("");

    try {
      const response = await api.get("/assets/search");
      setAssets(response.data.assets);

      if (response.data.assets.length === 0) {
        setMessage("No community assets available yet.");
      }
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to load catalogue.");
    }
  }



  async function handleSearch(event) {
    event.preventDefault();
    setMessage("");

    try {
      const params = new URLSearchParams();

      if (query) params.append("query", query);
      if (minDuration) params.append("minDuration", minDuration);
      if (maxDuration) params.append("maxDuration", maxDuration);
      // OR within a category, AND between categories (handled by the API).
      if (filterTags.length > 0) params.append("tags", filterTags.join(","));

      const response = await api.get(`/assets/search?${params.toString()}`);
      setAssets(response.data.assets);

      if (response.data.assets.length === 0) {
        setMessage("No matching community assets found.");
      }
    } catch (err) {
      setMessage(err.response?.data?.message || "Search failed.");
    }
  }

  useEffect(() => {
    loadCatalogue();
  }, []);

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

          <h1 className="text-3xl font-bold text-white">
            Search Shared Audio Assets
          </h1>

          <p className="text-sm text-on-surface-variant mt-2 max-w-2xl">
            Browse sounds uploaded by contributors across the platform. Producers
            can audition assets directly before selecting sounds for their
            sessions.
          </p>
        </div>

        <div className="bg-brand-dark border border-outline-variant rounded-xl p-4 min-w-44">
          <p className="font-mono text-[10px] text-on-surface-variant uppercase">
            Results Loaded
          </p>
          <p className="text-3xl font-bold text-brand-green">{assets.length}</p>
        </div>
      </section>

      <section className="flex gap-2">
        <button
          onClick={() => setActiveTab("catalogue")}
          className={`px-4 py-2 rounded-lg font-mono text-xs ${activeTab === "catalogue"
            ? "bg-brand-green text-brand-dark"
            : "bg-brand-dark border border-outline-variant text-white"
            }`}
        >
          CATALOGUE
        </button>

        <button
          onClick={() => setActiveTab("ai")}
          className={`px-4 py-2 rounded-lg font-mono text-xs ${activeTab === "ai"
            ? "bg-brand-green text-brand-dark"
            : "bg-brand-dark border border-outline-variant text-white"
            }`}
        >
          AI SIMILARITY
        </button>
      </section>

      {activeTab === "catalogue" && (
        <form
          onSubmit={handleSearch}
          className="bg-brand-surface border border-outline-variant rounded-xl p-5 grid grid-cols-1 lg:grid-cols-12 gap-4 items-end"
        >
          <div className="lg:col-span-6">
            <label className="block font-mono text-[10px] text-on-surface-variant uppercase tracking-widest mb-2">
              Title Query
            </label>

            <div className="relative">
              <SearchIcon className="absolute left-3 top-3.5 w-4 h-4 text-on-surface-variant" />
              <input
                className="w-full bg-brand-dark border border-outline-variant rounded-lg pl-10 pr-4 py-3 text-white outline-none focus:border-brand-green"
                type="text"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="vocal, kick, birkin, drone..."
              />
            </div>
          </div>

          <div className="lg:col-span-2">
            <label className="block font-mono text-[10px] text-on-surface-variant uppercase tracking-widest mb-2">
              Min Sec
            </label>

            <input
              className="w-full bg-brand-dark border border-outline-variant rounded-lg px-4 py-3 text-white outline-none focus:border-brand-green"
              type="number"
              value={minDuration}
              onChange={(event) => setMinDuration(event.target.value)}
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block font-mono text-[10px] text-on-surface-variant uppercase tracking-widest mb-2">
              Max Sec
            </label>

            <input
              className="w-full bg-brand-dark border border-outline-variant rounded-lg px-4 py-3 text-white outline-none focus:border-brand-green"
              type="number"
              value={maxDuration}
              onChange={(event) => setMaxDuration(event.target.value)}
            />
          </div>

          <div className="lg:col-span-12 border-t border-outline-variant pt-4">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => setShowTagFilters((open) => !open)}
                aria-expanded={showTagFilters}
                className="font-mono text-xs text-brand-cyan hover:text-brand-green"
              >
                {showTagFilters ? "HIDE TAG FILTERS" : "FILTER BY TAGS"}
                {filterTags.length > 0 && ` (${filterTags.length} selected)`}
              </button>

              {filterTags.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFilterTags([])}
                  className="font-mono text-xs text-on-surface-variant hover:text-red-400"
                >
                  CLEAR TAGS
                </button>
              )}
            </div>

            {showTagFilters && (
              <div className="mt-4">
                <p className="text-xs text-on-surface-variant mb-3">
                  Results match any selected tag within a category and all
                  selected categories.
                </p>
                <TagSelector
                  value={filterTags}
                  onChange={setFilterTags}
                  limit={false}
                  idPrefix="filter-tags"
                />
              </div>
            )}
          </div>

          <button
            type="submit"
            className="lg:col-span-2 bg-brand-green text-brand-dark font-mono text-xs font-bold tracking-widest px-5 py-3 rounded-lg hover:bg-brand-green/90 inline-flex items-center justify-center gap-2"
          >
            <SlidersHorizontal className="w-4 h-4" />
            SEARCH
          </button>
        </form>
      )}

      {activeTab === "ai" && (
        <section className="bg-brand-surface border border-outline-variant rounded-xl p-5">
          <div className="mb-4">
            <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest">
              AI Similarity Search
            </p>

            <h2 className="text-xl font-bold text-white mt-1">
              Select a source sound
            </h2>

            <p className="text-sm text-on-surface-variant mt-2">
              Choose one community asset as the reference. AudioSin will compare its
              VGGish embedding against other assets and return the closest matches.
            </p>

            <div className="mt-4 bg-brand-dark border border-outline-variant rounded-lg p-4">
              <p className="font-mono text-[10px] text-brand-cyan uppercase tracking-widest">
                How it works
              </p>

              <p className="text-sm text-on-surface-variant mt-2">
                AudioSin compares 128-dimensional VGGish audio embeddings generated during
                upload. Higher similarity scores indicate that the model considers two
                sounds closer within the learned audio embedding space.
              </p>

            </div>
          </div>

          {selectedSourceAsset && (
            <div className="mb-5 bg-brand-dark border border-brand-green/30 rounded-lg p-4">
              <p className="font-mono text-[10px] text-brand-green uppercase">
                Selected Source
              </p>

              <h3 className="text-white font-bold mt-1">
                {selectedSourceAsset.title}
              </h3>

              <button
                onClick={findSimilarSounds}
                disabled={aiLoading}
                className="mt-3 bg-brand-green text-brand-dark font-mono text-xs font-bold px-4 py-2 rounded-lg"
              >
                {aiLoading ? "ANALYZING..." : "FIND SIMILAR SOUNDS"}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {assets.map((asset) => (
              <button
                key={asset.sampleId}
                onClick={() => setSelectedSourceAsset(asset)}
                className={`text-left bg-brand-dark border rounded-lg p-4 transition-colors ${selectedSourceAsset?.sampleId === asset.sampleId
                  ? "border-brand-green"
                  : "border-outline-variant hover:border-brand-green/50"
                  }`}
              >
                <p className="text-white font-bold">{asset.title}</p>

                <p className="font-mono text-[10px] text-on-surface-variant mt-1">
                  {asset.stringSku}
                </p>

                <p className="font-mono text-[10px] text-brand-cyan mt-2">
                  {asset.embedding ? "AI READY" : "NO EMBEDDING"}
                </p>

                <div className="mt-2">
                  <TagList tags={asset.tags} />
                </div>
              </button>
            ))}
          </div>

          {similarResults.length > 0 && (
            <section className="mt-6">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest">
                    AI Results
                  </p>

                  <h2 className="text-white font-bold">
                    Top 3 Similar Sounds
                  </h2>
                </div>
              </div>

              <div className="space-y-3">
                {similarResults.map((result, index) => (
                  <div
                    key={result.asset.sampleId}
                    className="bg-brand-dark border border-outline-variant rounded-lg p-4"
                  >
                    <div className="flex items-start justify-between gap-4 mb-3">
                      <div>
                        <p className="text-white font-bold">
                          #{index + 1} {result.asset.title}
                        </p>

                        <div className="flex items-center gap-2 mt-1">
                          <span className="font-mono text-[10px] text-brand-green border border-brand-green/30 bg-brand-green/5 px-2 py-1 rounded">
                            {similarityLabel(result.similarityScore)}
                          </span>

                          <span className="font-mono text-[10px] text-brand-cyan">
                            {(result.similarityScore * 100).toFixed(1)}%
                          </span>
                        </div>

                        <div className="mt-2">
                          <TagList tags={result.asset.tags} />
                        </div>
                      </div>

                      <button
                        onClick={() => downloadAsset(result.asset)}
                        className="shrink-0 text-xs font-mono border border-outline-variant px-3 py-2 rounded-lg hover:border-brand-green"
                      >
                        DOWNLOAD
                      </button>
                    </div>

                    <div className="w-full">
                      <WaveformPlayer
                        assetId={result.asset.sampleId}
                        duration={result.asset.duration}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </section>
      )}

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
            Enter a title query or duration range to browse the shared catalogue.
          </p>
        </section>
      ) : (
        <section className="bg-brand-surface border border-outline-variant rounded-xl overflow-hidden">
          <div className="grid grid-cols-12 px-4 py-3 border-b border-outline-variant bg-brand-dark/50 font-mono text-[10px] text-on-surface-variant uppercase tracking-widest">
            <span className="col-span-4">Asset</span>
            <span className="col-span-3">Audition</span>
            <span className="col-span-2">Contributor</span>
            <span className="col-span-2">Technical</span>
            <span className="col-span-1 text-right">License</span>
          </div>

          <div className="divide-y divide-outline-variant">
            {assets.map((asset) => (
              <article
                key={asset.sampleId}
                className="grid grid-cols-1 lg:grid-cols-12 gap-4 p-4 items-center hover:bg-brand-surface-high/40 transition-colors"
              >
                <div className="lg:col-span-4 flex items-center gap-3 min-w-0">
                  <div className="w-10 h-10 bg-brand-dark border border-outline-variant rounded-lg flex items-center justify-center shrink-0">
                    <FileAudio className="w-5 h-5 text-brand-green" />
                  </div>

                  <div>
                    <h2 className="text-lg font-bold text-white">
                      {asset.title}
                    </h2>

                    <p className="font-mono text-[10px] text-on-surface-variant">
                      {asset.stringSku}
                    </p>

                    <div className="mt-2">
                      <TagList tags={asset.tags} />
                    </div>

                    <button
                      onClick={() => downloadAsset(asset)}
                      className="
      mt-2
      inline-flex
      items-center
      gap-1.5
      text-[10px]
      font-mono
      text-brand-cyan
      hover:text-brand-green
      transition-colors
    "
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
                    <span>{asset.duration}s</span>
                  </div>

                  <div className="bg-brand-dark border border-outline-variant rounded p-2">
                    <Gauge className="w-3.5 h-3.5 text-brand-blue mb-1" />
                    <span>{asset.sampleRate} Hz</span>
                  </div>
                </div>

                <div className="lg:col-span-1 text-right">
                  <span className="font-mono text-[9px] text-brand-green border border-brand-green/30 bg-brand-green/5 px-2 py-1 rounded">
                    {asset.licenseType}
                  </span>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export default Search;
