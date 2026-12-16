import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowLeft,
  Music,
  Edit3,
  Trash2,
  Save,
  X,
  Clock,
  Gauge,
  FileAudio,
  Download
} from "lucide-react";
import api from "../api/api";
import WaveformPlayer from "../components/WaveformPlayer";
import TagSelector from "../components/TagSelector";
import TagList from "../components/TagList";
import AssetDescriptors from "../components/AssetDescriptors";
import { downloadAsset } from "../utils/downloadAsset";

function Assets() {
  const [assets, setAssets] = useState([]);
  const [message, setMessage] = useState("");
  const [editingAssetId, setEditingAssetId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editLicenseType, setEditLicenseType] = useState("");
  const [editTags, setEditTags] = useState([]);
  const [downloadedAssets, setDownloadedAssets] = useState([]);
  const [activeTab, setActiveTab] = useState("uploaded");

  async function loadAssets() {
    try {
      const response = await api.get("/assets");
      setAssets(response.data.assets);
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to load assets.");
    }
  }

  async function loadDownloadedAssets() {
    try {
      const response = await api.get("/assets/downloads/me");
      setDownloadedAssets(response.data.downloads);
    } catch (err) {
      setMessage(
        err.response?.data?.message || "Failed to load downloaded assets."
      );
    }
  }

  function startEdit(asset) {
    setEditingAssetId(asset.sampleId);
    setEditTitle(asset.title);
    setEditLicenseType(asset.licenseType);
    setEditTags((asset.tags || []).map((tag) => tag.key));
    setMessage("");
  }

  function cancelEdit() {
    setEditingAssetId(null);
    setEditTitle("");
    setEditLicenseType("");
    setEditTags([]);
  }

  async function saveEdit(assetId) {
    try {
      await api.patch(`/assets/${assetId}`, {
        title: editTitle,
        licenseType: editLicenseType
      });

      await api.put(`/assets/${assetId}/tags`, { tags: editTags });

      setMessage("Asset updated successfully.");
      cancelEdit();
      loadAssets();
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to update asset.");
    }
  }

  async function handleDelete(assetId) {
    const confirmed = window.confirm("Delete this audio asset?");

    if (!confirmed) return;

    try {
      await api.delete(`/assets/${assetId}`);
      setMessage("Asset deleted successfully.");
      loadAssets();
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to delete asset.");
    }
  }

  useEffect(() => {
    loadAssets();
    loadDownloadedAssets();
  }, []);

  const activeList =
    activeTab === "uploaded"
      ? assets
      : downloadedAssets.map((download) => ({
        ...download.asset,
        downloadedAt: download.createdAt
      }));

  return (
    <div className="space-y-6">
      <Link
        to="/dashboard"
        className="inline-flex items-center gap-2 font-mono text-xs text-on-surface-variant hover:text-brand-green"
      >
        <ArrowLeft className="w-4 h-4" />
        BACK TO WORKSPACE
      </Link>

      <section className="bg-brand-surface border border-outline-variant rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest mb-2">
            Asset Library
          </p>

          <h1 className="text-3xl font-bold text-white">My Audio Assets</h1>

          <p className="text-sm text-on-surface-variant mt-2 max-w-xl">
            Review uploaded files, audition audio directly, edit metadata, or
            remove unused assets from the local catalogue.
          </p>
        </div>

        <div className="bg-brand-dark border border-outline-variant rounded-xl p-4 min-w-40">
          <p className="font-mono text-[10px] text-on-surface-variant uppercase">
            Total Assets
          </p>
          <p className="text-3xl font-bold text-brand-green">
            {activeTab === "uploaded"
              ? assets.length
              : downloadedAssets.length}
          </p>
        </div>
      </section>

      {message && (
        <div className="bg-brand-green/10 border border-brand-green/30 rounded-lg p-3 font-mono text-xs text-brand-green">
          {message}
        </div>
      )}

      <div className="flex gap-2 border-b border-outline-variant pb-2">
        <button
          onClick={() => setActiveTab("uploaded")}
          className={`font-mono text-xs px-4 py-2 rounded-lg border ${activeTab === "uploaded"
            ? "bg-brand-green text-brand-dark border-brand-green"
            : "bg-brand-dark text-on-surface-variant border-outline-variant"
            }`}
        >
          UPLOADED ASSETS
        </button>

        <button
          onClick={() => setActiveTab("downloaded")}
          className={`font-mono text-xs px-4 py-2 rounded-lg border ${activeTab === "downloaded"
            ? "bg-brand-green text-brand-dark border-brand-green"
            : "bg-brand-dark text-on-surface-variant border-outline-variant"
            }`}
        >
          DOWNLOADED ASSETS
        </button>
      </div>

      {activeList.length === 0 ? (
        <section className="bg-brand-surface border border-outline-variant rounded-xl p-10 text-center">
          <Music className="w-10 h-10 text-brand-green mx-auto mb-4" />
          <h2 className="text-white font-bold mb-2">No assets uploaded</h2>
          <p className="text-sm text-on-surface-variant mb-4">
            Start by ingesting your first audio file.
          </p>
          <Link
            to="/upload"
            className="inline-flex bg-brand-green text-brand-dark font-mono text-xs font-bold px-4 py-2 rounded-lg"
          >
            UPLOAD AUDIO
          </Link>
        </section>
      ) : (
        <section className="grid grid-cols-1 gap-4">
          {activeList.map((asset) => (
            <article
              key={asset.sampleId}
              className="bg-brand-surface border border-outline-variant rounded-xl p-5 hover:border-brand-green/40 transition-colors"
            >
              {editingAssetId === asset.sampleId ? (
                <div className="space-y-4">
                  <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest">
                    Edit Metadata
                  </p>

                  <div>
                    <label className="block font-mono text-[10px] text-on-surface-variant uppercase mb-2">
                      Title
                    </label>
                    <input
                      className="w-full bg-brand-dark border border-outline-variant rounded-lg px-4 py-3 text-white outline-none focus:border-brand-green"
                      type="text"
                      value={editTitle}
                      onChange={(event) => setEditTitle(event.target.value)}
                    />
                  </div>

                  <div>
                    <label className="block font-mono text-[10px] text-on-surface-variant uppercase mb-2">
                      License Type
                    </label>
                    <input
                      className="w-full bg-brand-dark border border-outline-variant rounded-lg px-4 py-3 text-white outline-none focus:border-brand-green"
                      type="text"
                      value={editLicenseType}
                      onChange={(event) =>
                        setEditLicenseType(event.target.value)
                      }
                    />
                  </div>

                  <div>
                    <p className="cyber-label mb-2">Contextual Tags</p>
                    <TagSelector
                      value={editTags}
                      onChange={setEditTags}
                      idPrefix={`edit-tags-${asset.sampleId}`}
                    />
                  </div>

                  <div className="flex gap-2">
                    <button
                      onClick={() => saveEdit(asset.sampleId)}
                      className="inline-flex items-center gap-2 bg-brand-green text-brand-dark font-mono text-xs font-bold px-4 py-2 rounded-lg"
                    >
                      <Save className="w-4 h-4" />
                      SAVE
                    </button>

                    <button
                      onClick={cancelEdit}
                      className="inline-flex items-center gap-2 bg-brand-dark border border-outline-variant text-on-surface font-mono text-xs px-4 py-2 rounded-lg"
                    >
                      <X className="w-4 h-4" />
                      CANCEL
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-center">
                  <div className="lg:col-span-5 space-y-3">
                    <div className="flex items-start gap-3">
                      <div className="w-11 h-11 bg-brand-dark border border-outline-variant rounded-lg flex items-center justify-center">
                        <FileAudio className="w-5 h-5 text-brand-green" />
                      </div>

                      <div>
                        <h2 className="text-lg font-bold text-white">
                          {asset.title}
                        </h2>
                        <p className="font-mono text-[10px] text-on-surface-variant">
                          {asset.stringSku}
                        </p>

                        {activeTab === "downloaded" && (
                          <p className="font-mono text-[10px] text-on-surface-variant mt-1">
                            Downloaded: {new Date(asset.downloadedAt).toLocaleDateString()}
                          </p>
                        )}

                      </div>
                    </div>

                    <AssetDescriptors descriptor={asset.descriptor} compact />

                    <TagList tags={asset.tags} emptyText="No tags" />

                    <WaveformPlayer assetId={asset.sampleId} duration={asset.duration} />
                  </div>

                  <div className="lg:col-span-5 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
                    <div className="bg-brand-dark border border-outline-variant rounded-lg p-3">
                      <Clock className="w-4 h-4 text-brand-green mb-2" />
                      <p className="font-mono text-[10px] text-on-surface-variant uppercase">
                        Duration
                      </p>
                      <p className="text-white">{asset.duration}s</p>
                    </div>

                    <div className="bg-brand-dark border border-outline-variant rounded-lg p-3">
                      <Gauge className="w-4 h-4 text-brand-cyan mb-2" />
                      <p className="font-mono text-[10px] text-on-surface-variant uppercase">
                        Sample Rate
                      </p>
                      <p className="text-white">{asset.sampleRate} Hz</p>
                    </div>

                    <div className="bg-brand-dark border border-outline-variant rounded-lg p-3">
                      <p className="font-mono text-[10px] text-on-surface-variant uppercase">
                        Bit Depth
                      </p>
                      <p className="text-white">{asset.bitDepth}</p>
                    </div>

                    <div className="bg-brand-dark border border-outline-variant rounded-lg p-3">
                      <p className="font-mono text-[10px] text-on-surface-variant uppercase">
                        License
                      </p>
                      <p className="text-white truncate">{asset.licenseType}</p>
                    </div>
                  </div>

                  <div className="lg:col-span-2 flex lg:flex-col gap-2 justify-end">
                    <button
                      onClick={() => downloadAsset(asset)}
                      className="inline-flex items-center justify-center gap-2 bg-brand-dark border border-outline-variant hover:border-brand-cyan text-on-surface hover:text-brand-cyan font-mono text-xs px-4 py-2 rounded-lg transition-colors"
                    >
                      <Download className="w-4 h-4" />
                      GET FILE
                    </button>

                    {activeTab === "uploaded" && (
                      <>
                        <button
                          onClick={() => startEdit(asset)}
                          className="inline-flex items-center justify-center gap-2 bg-brand-dark border border-outline-variant hover:border-brand-green text-on-surface hover:text-brand-green font-mono text-xs px-4 py-2 rounded-lg transition-colors"
                        >
                          <Edit3 className="w-4 h-4" />
                          EDIT
                        </button>

                        <button
                          onClick={() => handleDelete(asset.sampleId)}
                          className="inline-flex items-center justify-center gap-2 bg-red-500/10 border border-red-500/30 hover:border-red-500 text-red-400 font-mono text-xs px-4 py-2 rounded-lg transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                          DELETE
                        </button>
                      </>
                    )}
                  </div>
                </div>
              )}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}

export default Assets;
