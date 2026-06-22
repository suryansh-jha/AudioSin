import { useState } from "react";
import { Link } from "react-router-dom";
import WaveformPlayer from "../components/WaveformPlayer";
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

function audioUrl(asset) {
  return `http://localhost:5000/${asset.filePath.replaceAll("\\", "/")}`;
}

function Search() {
  const [query, setQuery] = useState("");
  const [minDuration, setMinDuration] = useState("");
  const [maxDuration, setMaxDuration] = useState("");
  const [assets, setAssets] = useState([]);
  const [message, setMessage] = useState("");

  async function handleSearch(event) {
    event.preventDefault();
    setMessage("");

    try {
      const params = new URLSearchParams();

      if (query) params.append("query", query);
      if (minDuration) params.append("minDuration", minDuration);
      if (maxDuration) params.append("maxDuration", maxDuration);

      const response = await api.get(`/assets/search?${params.toString()}`);
      setAssets(response.data.assets);

      if (response.data.assets.length === 0) {
        setMessage("No matching community assets found.");
      }
    } catch (err) {
      setMessage(err.response?.data?.message || "Search failed.");
    }
  }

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

        <button
          type="submit"
          className="lg:col-span-2 bg-brand-green text-brand-dark font-mono text-xs font-bold tracking-widest px-5 py-3 rounded-lg hover:bg-brand-green/90 inline-flex items-center justify-center gap-2"
        >
          <SlidersHorizontal className="w-4 h-4" />
          SEARCH
        </button>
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
                  <WaveformPlayer src={audioUrl(asset)} duration={asset.duration} />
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