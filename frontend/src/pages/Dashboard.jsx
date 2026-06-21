import { Link } from "react-router-dom";
import {
  UploadCloud,
  Music,
  Search,
  ShieldCheck,
  Sparkles
} from "lucide-react";

function Dashboard() {
  const user = JSON.parse(localStorage.getItem("audiosin_user"));
  const role = user?.role || user?.userRole;

  return (
    <div className="space-y-6">
      <section className="bg-brand-surface border border-outline-variant rounded-xl p-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-80 h-full bg-linear-to-l from-brand-green/10 to-transparent pointer-events-none" />

        <div className="relative space-y-2">
          <h2 className="text-2xl font-bold text-white flex items-center gap-2">
            AudioSin Workspace
            
          </h2>

          <p className="text-sm text-on-surface-variant font-mono">
            Authenticated audio asset management environment.
          </p>

          <div className="flex gap-3 text-xs font-mono pt-2">
            <span className="px-3 py-1 bg-brand-dark border border-outline-variant rounded">
              {user?.email}
            </span>
            <span className="px-3 py-1 bg-brand-green/10 text-brand-green border border-brand-green/30 rounded">
              {role}
            </span>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Link
          to="/upload"
          className="bg-brand-surface border border-outline-variant hover:border-brand-green rounded-xl p-5 transition-colors group"
        >
          <UploadCloud className="w-7 h-7 text-brand-green mb-4" />
          <h3 className="text-white font-bold mb-1">Upload Audio</h3>
          <p className="text-sm text-on-surface-variant">
            Add WAV, MP3, FLAC, or OGG assets and extract metadata.
          </p>
        </Link>

        <Link
          to="/assets"
          className="bg-brand-surface border border-outline-variant hover:border-brand-cyan rounded-xl p-5 transition-colors"
        >
          <Music className="w-7 h-7 text-brand-cyan mb-4" />
          <h3 className="text-white font-bold mb-1">Asset Library</h3>
          <p className="text-sm text-on-surface-variant">
            Review, audition, edit, and delete uploaded assets.
          </p>
        </Link>

        <Link
          to="/search"
          className="bg-brand-surface border border-outline-variant hover:border-brand-blue rounded-xl p-5 transition-colors"
        >
          <Search className="w-7 h-7 text-brand-blue mb-4" />
          <h3 className="text-white font-bold mb-1">Search Audio</h3>
          <p className="text-sm text-on-surface-variant">
            Search by title and filter assets by duration.
          </p>
        </Link>
      </section>

      {role === "ADMIN" && (
        <section>
          <Link
            to="/admin"
            className="block bg-brand-surface border border-brand-green/30 hover:border-brand-green rounded-xl p-5 transition-colors"
          >
            <ShieldCheck className="w-7 h-7 text-brand-green mb-4" />
            <h3 className="text-white font-bold mb-1">Admin Dashboard</h3>
            <p className="text-sm text-on-surface-variant">
              View users, logs, assets, and system statistics.
            </p>
          </Link>
        </section>
      )}

      <section className="bg-brand-surface border border-outline-variant rounded-xl p-6">
        <div className="flex items-center justify-between mb-5">
          <h3 className="font-mono text-xs text-brand-green uppercase tracking-widest">
            Signal Pipeline
          </h3>

          <span className="font-mono text-[10px] text-on-surface-variant">
            INPUT → INDEX → AUDITION → CURATE
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          {[
            {
              label: "Ingest",
              detail: "Upload and validate audio payloads."
            },
            {
              label: "Analyze",
              detail: "Extract duration, sample rate, and bit depth."
            },
            {
              label: "Audition",
              detail: "Preview assets directly in the browser."
            },
            {
              label: "Curate",
              detail: "Search, edit metadata, or remove assets."
            }
          ].map((step) => (
            <div
              key={step.label}
              className="bg-brand-dark border border-outline-variant rounded-lg p-4 relative overflow-hidden"
            >
              <div className="absolute top-0 left-0 h-full w-1 bg-brand-green/70" />

              <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest mb-2">
                {step.label}
              </p>

              <p className="text-sm text-on-surface-variant leading-relaxed">
                {step.detail}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export default Dashboard;