import { useEffect, useState } from "react";
import {
  ShieldCheck,
  Users,
  Database,
  Activity,
  FileAudio,
  UserRound,
  Terminal,
  Clock,
  Sparkles
} from "lucide-react";
import { Link } from "react-router-dom";
import api from "../api/api";

function formatDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleString();
}

function Admin() {
  const [stats, setStats] = useState(null);
  const [users, setUsers] = useState([]);
  const [assets, setAssets] = useState([]);
  const [logs, setLogs] = useState([]);
  const [message, setMessage] = useState("");

  async function loadAdminData() {
    try {
      const [statsRes, usersRes, assetsRes, logsRes] = await Promise.all([
        api.get("/admin/stats"),
        api.get("/admin/users"),
        api.get("/admin/assets"),
        api.get("/admin/logs")
      ]);

      setStats(statsRes.data.stats);
      setUsers(statsRes ? usersRes.data.users : []);
      setAssets(assetsRes.data.assets);
      setLogs(logsRes.data.logs);
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to load admin data.");
    }
  }

  useEffect(() => {
    loadAdminData();
  }, []);

  const recentUsers = users.slice(0, 8);
  const recentAssets = assets.slice(0, 8);
  const recentLogs = logs.slice(0, 12);

  return (
    <div className="space-y-6">
      <section className="bg-brand-surface border border-outline-variant rounded-xl p-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-full bg-linear-to-l from-brand-blue/10 to-transparent pointer-events-none" />

        <div className="relative flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest mb-2">
              Administrative Control Layer
            </p>

            <h1 className="text-3xl font-bold text-white flex items-center gap-3">
              AudioSin Control Center
              <span className="font-mono text-[10px] text-brand-green border border-brand-green/30 px-2 py-1 rounded">
                ADMIN NODE
              </span>
            </h1>

            <p className="text-sm text-on-surface-variant mt-2 max-w-2xl">
              Monitor users, uploaded assets, and system activity from a single
              operational workspace. This view is restricted to administrator
              accounts through role-based access control.
            </p>

            <Link
              to="/admin/judge"
              className="inline-flex items-center gap-2 mt-4 font-mono text-xs text-brand-dark bg-brand-green px-4 py-2 rounded-lg hover:bg-brand-green/90"
            >
              RELEVANCE JUDGING (EVALUATION)
            </Link>
          </div>

          <div className="bg-brand-dark border border-brand-green/30 rounded-xl p-4 min-w-48">
            <p className="font-mono text-[10px] text-on-surface-variant uppercase">
              System Health
            </p>
            <p className="text-brand-green font-mono text-sm mt-1">
              RBAC_ACTIVE / API_SYNC_OK
            </p>
          </div>
        </div>
      </section>

      {message && (
        <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 font-mono text-xs text-red-400">
          {message}
        </div>
      )}

      {stats && (
        <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-brand-surface border border-outline-variant rounded-xl p-5">
            <Users className="w-5 h-5 text-brand-green mb-4" />
            <p className="font-mono text-[10px] text-on-surface-variant uppercase tracking-widest">
              Users
            </p>
            <p className="text-3xl font-bold text-white mt-1">
              {stats.userCount}
            </p>
          </div>

          <div className="bg-brand-surface border border-outline-variant rounded-xl p-5">
            <Database className="w-5 h-5 text-brand-cyan mb-4" />
            <p className="font-mono text-[10px] text-on-surface-variant uppercase tracking-widest">
              Assets
            </p>
            <p className="text-3xl font-bold text-white mt-1">
              {stats.assetCount}
            </p>
          </div>

          <div className="bg-brand-surface border border-outline-variant rounded-xl p-5">
            <Sparkles className="w-5 h-5 text-brand-blue mb-4" />

            <p className="font-mono text-[10px] text-on-surface-variant uppercase tracking-widest">
              AI Processed
            </p>

            <p className="text-3xl font-bold text-white mt-1">
              {stats.aiProcessedAssets}
            </p>
          </div>

          <div className="bg-brand-surface border border-outline-variant rounded-xl p-5">
            <Activity className="w-5 h-5 text-brand-green mb-4" />
            <p className="font-mono text-[10px] text-on-surface-variant uppercase tracking-widest">
              Logs
            </p>
            <p className="text-3xl font-bold text-white mt-1">
              {stats.logCount}
            </p>
          </div>
        </section>
      )}

      <section className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        <div className="xl:col-span-7 bg-brand-surface border border-outline-variant rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-outline-variant bg-brand-dark/40 flex items-center justify-between">
            <h2 className="font-mono text-xs text-white uppercase tracking-widest flex items-center gap-2">
              <UserRound className="w-4 h-4 text-brand-green" />
              User Registry
            </h2>

            <span className="font-mono text-[10px] text-on-surface-variant">
              Latest {recentUsers.length}
            </span>
          </div>

          <div className="divide-y divide-outline-variant">
            {recentUsers.map((user) => (
              <div
                key={user.id}
                className="grid grid-cols-1 md:grid-cols-12 gap-3 px-5 py-4 items-center hover:bg-brand-surface-high/30 transition-colors"
              >
                <div className="md:col-span-6 min-w-0">
                  <p className="text-sm font-semibold text-white truncate">
                    {user.email}
                  </p>
                  <p className="font-mono text-[10px] text-on-surface-variant truncate">
                    {user.id}
                  </p>
                </div>

                <div className="md:col-span-3">
                  <span className="font-mono text-[10px] px-2 py-1 rounded border border-brand-blue/30 bg-brand-blue/10 text-brand-blue">
                    {user.userRole}
                  </span>
                </div>

                <div className="md:col-span-3 md:text-right">
                  <span
                    className={`font-mono text-[10px] px-2 py-1 rounded border ${user.isActive
                      ? "border-brand-green/30 bg-brand-green/10 text-brand-green"
                      : "border-red-500/30 bg-red-500/10 text-red-400"
                      }`}
                  >
                    {user.isActive ? "ACTIVE" : "DISABLED"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="xl:col-span-5 bg-brand-surface border border-outline-variant rounded-xl overflow-hidden">
          <div className="px-5 py-4 border-b border-outline-variant bg-brand-dark/40">
            <h2 className="font-mono text-xs text-white uppercase tracking-widest flex items-center gap-2">
              <Terminal className="w-4 h-4 text-brand-green" />
              Recent Activity
            </h2>
          </div>

          <div className="max-h-[420px] overflow-y-auto divide-y divide-outline-variant">
            {recentLogs.map((log) => (
              <div
                key={log.logId}
                className="px-5 py-3 hover:bg-brand-surface-high/30 transition-colors"
              >
                <div className="flex items-center justify-between gap-3 mb-1">
                  <span className="font-mono text-[10px] text-brand-green border border-brand-green/30 bg-brand-green/5 px-2 py-0.5 rounded">
                    {log.actionType}
                  </span>

                  <span className="font-mono text-[9px] text-on-surface-variant flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatDate(log.timestamp)}
                  </span>
                </div>

                <p className="text-sm text-white truncate">
                  {log.activityContext}
                </p>

                <p className="font-mono text-[10px] text-on-surface-variant mt-1 truncate">
                  {log.user?.email || "system"}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {stats && (
        <section className="bg-brand-surface border border-outline-variant rounded-xl p-5">
          <div className="flex items-center gap-2 mb-4">
            <Sparkles className="w-5 h-5 text-brand-green" />

            <h2 className="font-mono text-xs text-white uppercase tracking-widest">
              Audio Intelligence
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <div>
              <p className="font-mono text-[10px] text-on-surface-variant uppercase">
                Model
              </p>

              <p className="text-white font-semibold mt-1">
                {stats.embeddingModel}
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] text-on-surface-variant uppercase">
                Dimensions
              </p>

              <p className="text-white font-semibold mt-1">
                {stats.embeddingDimensions}
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] text-on-surface-variant uppercase">
                AI Assets
              </p>

              <p className="text-white font-semibold mt-1">
                {stats.aiProcessedAssets}
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] text-on-surface-variant uppercase">
                Similarity Search
              </p>

              <p className="text-brand-green font-semibold mt-1">
                ACTIVE
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] text-on-surface-variant uppercase">
                Tempo / Key Backend
              </p>

              <p className="text-white font-semibold mt-1" data-testid="descriptor-backend">
                {stats.descriptorBackend || "not loaded"}
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] text-on-surface-variant uppercase">
                Reliable Tempo / Key
              </p>

              <p className="text-white font-semibold mt-1" data-testid="descriptor-coverage">
                {stats.tempoStatus?.AVAILABLE || 0} / {stats.keyStatus?.AVAILABLE || 0}
                <span className="text-on-surface-variant font-normal"> of {stats.assetCount}</span>
              </p>
            </div>

            <div>
              <p className="font-mono text-[10px] text-on-surface-variant uppercase">
                Tagged Assets
              </p>

              <p className="text-white font-semibold mt-1">
                {stats.taggedAssets ?? 0}
              </p>
            </div>
          </div>
        </section>
      )}

      <section className="bg-brand-surface border border-outline-variant rounded-xl overflow-hidden">
        <div className="px-5 py-4 border-b border-outline-variant bg-brand-dark/40 flex items-center justify-between">
          <h2 className="font-mono text-xs text-white uppercase tracking-widest flex items-center gap-2">
            <FileAudio className="w-4 h-4 text-brand-cyan" />
            Recent Asset Uploads
          </h2>

          <span className="font-mono text-[10px] text-on-surface-variant">
            Latest {recentAssets.length}
          </span>
        </div>

        <div className="divide-y divide-outline-variant">
          {recentAssets.map((asset) => (
            <div
              key={asset.sampleId}
              className="grid grid-cols-1 md:grid-cols-12 gap-3 px-5 py-4 items-center hover:bg-brand-surface-high/30 transition-colors"
            >
              <div className="md:col-span-5 min-w-0">
                <p className="text-sm font-semibold text-white truncate">
                  {asset.title}
                </p>
                <p className="font-mono text-[10px] text-on-surface-variant truncate">
                  {asset.stringSku}
                </p>
              </div>

              <div className="md:col-span-3 min-w-0">
                <p className="font-mono text-[10px] text-on-surface-variant truncate">
                  {asset.user?.email || "Unknown uploader"}
                </p>
              </div>

              <div className="md:col-span-2">
                <span className="font-mono text-[10px] text-brand-cyan">
                  {asset.duration.toFixed(1)}s
                </span>
              </div>

              <div className="md:col-span-2 md:text-right">
                <span className="font-mono text-[10px] text-on-surface-variant">
                  {formatDate(asset.createdAt)}
                </span>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="bg-brand-surface border border-outline-variant rounded-xl p-5">
        <div className="flex items-start gap-3">
          <ShieldCheck className="w-5 h-5 text-brand-green shrink-0 mt-0.5" />

          <div>
            <h2 className="text-sm font-bold text-white">
              Security Note
            </h2>

            <p className="text-sm text-on-surface-variant mt-1">
              This interface is protected by JWT authentication and role-based
              authorization. Non-admin users cannot access this route or query
              administrative reporting endpoints.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Admin;
