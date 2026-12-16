import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowLeft, UploadCloud, FileAudio, Activity } from "lucide-react";
import api from "../api/api";
import WaveformPlayer from "../components/WaveformPlayer";
import TagSelector from "../components/TagSelector";
import TagList from "../components/TagList";
import AssetDescriptors from "../components/AssetDescriptors";

function Upload() {
  const [title, setTitle] = useState("");
  const [audioFile, setAudioFile] = useState(null);
  const [message, setMessage] = useState("");
  const [uploadedAsset, setUploadedAsset] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [tags, setTags] = useState([]);
  // Changing the key re-creates the file input, so the same file can be
  // chosen again after an upload (browsers skip "change" otherwise).
  const [fileInputKey, setFileInputKey] = useState(0);

  async function handleSubmit(event) {
    event.preventDefault();

    // Prevent duplicate submissions while a file is being processed.
    if (isUploading) return;

    setMessage("");
    setUploadedAsset(null);

    if (!title || !audioFile) {
      setMessage("Title and audio file are required.");
      return;
    }

    const formData = new FormData();
    formData.append("title", title);
    formData.append("tags", JSON.stringify(tags));
    formData.append("audio", audioFile);

    setIsUploading(true);
    setProgress(0);

    try {
      const response = await api.post("/assets/upload", formData, {
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            setProgress(
              Math.round((progressEvent.loaded / progressEvent.total) * 100)
            );
          }
        }
      });

      setMessage(response.data.message);
      setUploadedAsset(response.data.asset);
      setTitle("");
      setAudioFile(null);
      setTags([]);
      setFileInputKey((key) => key + 1);
    } catch (err) {
      setMessage(
        err.response?.data?.message ||
          "Upload failed. Check your connection and try again."
      );
    } finally {
      setIsUploading(false);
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

      <section className="bg-brand-surface border border-outline-variant rounded-xl p-6">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest mb-2">
              Asset Ingestion
            </p>

            <h1 className="text-3xl font-bold text-white">
              Upload Audio Payload
            </h1>

            <p className="text-sm text-on-surface-variant mt-2 max-w-xl">
              Add a new audio asset to the local library. AudioSin validates the
              file, stores it, extracts metadata, and makes it available for
              auditioning.
            </p>
          </div>

          <div className="hidden md:flex w-14 h-14 rounded-xl bg-brand-green/10 border border-brand-green/30 items-center justify-center">
            <UploadCloud className="w-7 h-7 text-brand-green" />
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <form
          onSubmit={handleSubmit}
          className="lg:col-span-2 bg-brand-surface border border-outline-variant rounded-xl p-6 space-y-5"
        >
          <div>
            <label className="block font-mono text-[10px] text-on-surface-variant uppercase tracking-widest mb-2">
              Asset Title
            </label>

            <input
              className="w-full bg-brand-dark border border-outline-variant rounded-lg px-4 py-3 text-white outline-none focus:border-brand-green"
              type="text"
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Example: Warehouse Vocal Stem"
            />
          </div>

          <div>
            <label className="block font-mono text-[10px] text-on-surface-variant uppercase tracking-widest mb-2">
              Audio File
            </label>

            <label className="block border border-dashed border-brand-green/40 bg-brand-dark/60 rounded-xl p-8 cursor-pointer hover:border-brand-green transition-colors">
              <input
                key={fileInputKey}
                className="hidden"
                type="file"
                accept=".mp3,.wav,.flac"
                onChange={(event) => setAudioFile(event.target.files[0])}
              />

              <div className="flex flex-col items-center text-center gap-3">
                <FileAudio className="w-9 h-9 text-brand-green" />

                <div>
                  <p className="text-white font-semibold">
                    {audioFile ? audioFile.name : "Select an audio file"}
                  </p>

                  <p className="text-xs text-on-surface-variant font-mono mt-1">
                    MP3 / WAV / FLAC · max 50MB
                  </p>
                </div>
              </div>
            </label>
          </div>

          <div>
            <p className="cyber-label mb-1">Contextual Tags (optional)</p>
            <p className="text-xs text-on-surface-variant mb-3">
              Choose up to three per category. Tags help others find the
              sample by source, role, style and mood. Tempo and key are
              detected automatically.
            </p>
            <TagSelector value={tags} onChange={setTags} idPrefix="upload-tags" />
          </div>

          {message && (
            <p className="text-sm font-mono text-brand-green">{message}</p>
          )}

          <button
            type="submit"
            disabled={isUploading}
            className="bg-brand-green text-brand-dark font-mono text-xs font-bold tracking-widest px-5 py-3 rounded-lg hover:bg-brand-green/90 disabled:opacity-50 disabled:cursor-wait"
          >
            {isUploading
              ? progress < 100
                ? `UPLOADING ${progress}%`
                : "ANALYSING AUDIO..."
              : "COMMIT ASSET"}
          </button>
        </form>

        <aside className="bg-brand-surface border border-outline-variant rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2">
            <Activity className="w-4 h-4 text-brand-green" />
            <h2 className="font-mono text-xs text-brand-green uppercase tracking-widest">
              Processing Chain
            </h2>
          </div>

          {[
            "Validate type, content and duplicates",
            "Store local asset file",
            "Extract technical metadata",
            "VGGish embedding + tempo and key",
            "Create searchable database record"
          ].map((item) => (
            <div
              key={item}
              className="bg-brand-dark border border-outline-variant rounded-lg p-3 text-sm text-on-surface-variant"
            >
              {item}
            </div>
          ))}
        </aside>
      </section>

      {uploadedAsset && (
        <section className="bg-brand-surface border border-brand-green/30 rounded-xl p-6">
          <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest mb-3">
            Ingestion Complete
          </p>

          <h2 className="text-xl font-bold text-white mb-4">
            {uploadedAsset.title}
          </h2>

          <div className="mb-4 space-y-2">
            <AssetDescriptors descriptor={uploadedAsset.descriptor} />
            <TagList tags={uploadedAsset.tags} emptyText="No tags selected" />
          </div>

          <WaveformPlayer
            assetId={uploadedAsset.sampleId}
            duration={uploadedAsset.duration}
          />

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-sm">
            <p className="bg-brand-dark border border-outline-variant rounded-lg p-3">
              <strong>SKU:</strong> {uploadedAsset.stringSku}
            </p>
            <p className="bg-brand-dark border border-outline-variant rounded-lg p-3">
              <strong>Duration:</strong> {uploadedAsset.duration}s
            </p>
            <p className="bg-brand-dark border border-outline-variant rounded-lg p-3">
              <strong>Sample Rate:</strong> {uploadedAsset.sampleRate} Hz
            </p>
            <p className="bg-brand-dark border border-outline-variant rounded-lg p-3">
              <strong>Bit Depth:</strong> {uploadedAsset.bitDepth}
            </p>
            <p className="bg-brand-dark border border-outline-variant rounded-lg p-3 md:col-span-2">
              <strong>Original File:</strong> {uploadedAsset.originalFilename}
            </p>
          </div>
        </section>
      )}
    </div>
  );
}

export default Upload;
