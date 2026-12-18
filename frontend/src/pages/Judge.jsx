import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, CheckCircle2, Circle, EyeOff, Eye, SkipForward } from "lucide-react";
import api from "../api/api";
import WaveformPlayer from "../components/WaveformPlayer";

// Relevance judging for the R1-R4 evaluation (thesis Section 4.4).
// Items come from evaluation/pool.json (npm run eval:pool): the top
// results of all four modes, merged and shuffled, so the judge cannot
// tell which mode retrieved an item. Each click is saved immediately
// to evaluation/relevance.csv.

const LEVELS = [
  { value: 0, label: "0 · Not relevant", hint: "Would not use it as an alternative to the query" },
  { value: 1, label: "1 · Partly relevant", hint: "Shares useful qualities but differs clearly" },
  { value: 2, label: "2 · Highly relevant", hint: "A good alternative for the same musical purpose" }
];

function progressOf(query) {
  const judged = query.items.filter((item) => item.relevance !== null).length;
  return { judged, total: query.items.length, done: judged === query.items.length };
}

function Judge() {
  const [pool, setPool] = useState(null);
  const [error, setError] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [showTitles, setShowTitles] = useState(false);
  const [saving, setSaving] = useState({});

  useEffect(() => {
    let active = true;

    api
      .get("/admin/evaluation/pool")
      .then((response) => {
        if (!active) return;
        setPool(response.data);
        const firstOpen = response.data.queries.find((q) => !progressOf(q).done) || response.data.queries[0];
        setSelectedId(firstOpen?.id ?? null);
      })
      .catch((err) => {
        if (active) setError(err.response?.data?.message || "Could not load the evaluation pool.");
      });

    return () => {
      active = false;
    };
  }, []);

  const query = useMemo(
    () => pool?.queries.find((q) => q.id === selectedId) ?? null,
    [pool, selectedId]
  );

  const judgedTotal = pool ? pool.queries.reduce((sum, q) => sum + progressOf(q).judged, 0) : 0;
  const total = pool ? pool.queries.reduce((sum, q) => sum + q.items.length, 0) : 0;

  function updateLocal(queryId, assetId, relevance) {
    setPool((current) => ({
      ...current,
      queries: current.queries.map((q) =>
        q.id !== queryId
          ? q
          : { ...q, items: q.items.map((item) => (item.assetId === assetId ? { ...item, relevance } : item)) }
      )
    }));
  }

  async function judge(item, relevance) {
    const key = `${query.id}|${item.assetId}`;
    const previous = item.relevance;
    const next = previous === relevance ? null : relevance; // click again to clear

    updateLocal(query.id, item.assetId, next);
    setSaving((s) => ({ ...s, [key]: "saving" }));

    try {
      await api.put("/admin/evaluation/judgments", {
        queryId: query.id,
        assetId: item.assetId,
        relevance: next
      });
      setSaving((s) => ({ ...s, [key]: "saved" }));
    } catch (err) {
      updateLocal(query.id, item.assetId, previous);
      setSaving((s) => ({ ...s, [key]: "error" }));
      setError(err.response?.data?.message || "Judgement could not be saved.");
    }
  }

  function nextOpenQuery() {
    const index = pool.queries.findIndex((q) => q.id === selectedId);
    const ordered = [...pool.queries.slice(index + 1), ...pool.queries.slice(0, index)];
    const next = ordered.find((q) => !progressOf(q).done);
    if (next) setSelectedId(next.id);
  }

  return (
    <div className="space-y-6">
      <Link
        to="/admin"
        className="inline-flex items-center gap-2 font-mono text-xs text-on-surface-variant hover:text-brand-green"
      >
        <ArrowLeft className="w-4 h-4" />
        BACK TO ADMIN
      </Link>

      <section className="bg-brand-surface border border-outline-variant rounded-xl p-6 flex flex-col lg:flex-row lg:items-end justify-between gap-5">
        <div>
          <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest mb-2">
            Evaluation · Relevance judging
          </p>
          <h1 className="text-3xl font-bold text-white">Judge retrieval results</h1>
          <p className="text-sm text-on-surface-variant mt-2 max-w-3xl">
            Listen to the query, then rate each result as an alternative for the same musical
            purpose. Results from R1-R4 are mixed and shuffled, so you cannot see which mode
            found them. Every click is saved to <span className="font-mono">evaluation/relevance.csv</span>.
          </p>
        </div>

        {pool && (
          <div className="bg-brand-dark border border-outline-variant rounded-xl p-4 min-w-52" data-testid="judge-progress">
            <p className="font-mono text-[10px] text-on-surface-variant uppercase">Judged</p>
            <p className="text-3xl font-bold text-brand-green">
              {judgedTotal}
              <span className="text-base text-on-surface-variant"> / {total}</span>
            </p>
            <div className="score-bar mt-2">
              <span style={{ width: `${total ? (judgedTotal / total) * 100 : 0}%` }} />
            </div>
          </div>
        )}
      </section>

      {error && (
        <div className="bg-brand-dark border border-red-500/40 rounded-lg p-3 font-mono text-xs text-red-300" role="alert">
          {error}
        </div>
      )}

      {pool && (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <nav className="bg-brand-surface border border-outline-variant rounded-xl p-3 space-y-1 h-fit" aria-label="Queries">
            {pool.queries.map((q) => {
              const p = progressOf(q);
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setSelectedId(q.id)}
                  aria-current={q.id === selectedId ? "true" : undefined}
                  className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-left ${q.id === selectedId ? "bg-brand-green/10 border border-brand-green/40" : "hover:bg-brand-dark"}`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    {p.done
                      ? <CheckCircle2 className="w-4 h-4 text-brand-green shrink-0" />
                      : <Circle className="w-4 h-4 text-on-surface-variant shrink-0" />}
                    <span className="cyber-label truncate">{q.id}</span>
                  </span>
                  <span className="font-mono text-[10px] text-on-surface-variant">{p.judged}/{p.total}</span>
                </button>
              );
            })}
          </nav>

          {query && (
            <section className="lg:col-span-3 space-y-4" data-testid="judge-query">
              <div className="bg-brand-surface border border-brand-green/30 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <p className="cyber-label">Query {query.id}</p>
                    <h2 className="text-xl font-bold text-white">{query.title}</h2>
                    {query.note && <p className="text-xs text-on-surface-variant mt-1">{query.note}</p>}
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setShowTitles((v) => !v)}
                      className="cyber-label inline-flex items-center gap-1 hover:text-brand-green"
                      aria-pressed={showTitles}
                    >
                      {showTitles ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      {showTitles ? "Hide result titles" : "Show result titles"}
                    </button>
                    <button
                      type="button"
                      onClick={nextOpenQuery}
                      className="cyber-label inline-flex items-center gap-1 hover:text-brand-green"
                    >
                      <SkipForward className="w-3.5 h-3.5" />
                      Next open query
                    </button>
                  </div>
                </div>

                <WaveformPlayer
                  key={query.id}
                  assetId={query.type === "asset" ? query.assetId : undefined}
                  streamUrl={query.type === "file" ? `/admin/evaluation/queries/${encodeURIComponent(query.id)}/audio` : undefined}
                />

                <ul className="grid grid-cols-1 md:grid-cols-3 gap-2 pt-1">
                  {LEVELS.map((level) => (
                    <li key={level.value} className="text-xs text-on-surface-variant">
                      <span className="text-white font-semibold">{level.label}</span>: {level.hint}
                    </li>
                  ))}
                </ul>
              </div>

              {query.items.map((item, index) => {
                const status = saving[`${query.id}|${item.assetId}`];
                return (
                  <article
                    key={item.assetId}
                    className="bg-brand-surface border border-outline-variant rounded-xl p-4 space-y-3"
                    data-testid="judge-item"
                    data-judged={item.relevance !== null}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-white font-semibold">
                        Result {index + 1}
                        {showTitles && <span className="text-on-surface-variant font-normal"> · {item.title}</span>}
                      </p>
                      <span className="font-mono text-[10px] text-on-surface-variant" aria-live="polite">
                        {status === "saving" ? "saving..." : status === "saved" ? "saved" : status === "error" ? "not saved" : ""}
                      </span>
                    </div>

                    <WaveformPlayer assetId={item.assetId} />

                    <div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label={`Relevance of result ${index + 1}`}>
                      {LEVELS.map((level) => (
                        <button
                          key={level.value}
                          type="button"
                          role="radio"
                          aria-checked={item.relevance === level.value}
                          aria-pressed={item.relevance === level.value}
                          data-kind="mode"
                          data-relevance={level.value}
                          className="cyber-chip"
                          onClick={() => judge(item, level.value)}
                        >
                          {level.label}
                        </button>
                      ))}
                    </div>
                  </article>
                );
              })}
            </section>
          )}
        </div>
      )}
    </div>
  );
}

export default Judge;
