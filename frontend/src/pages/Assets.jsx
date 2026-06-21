import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/api";

function Assets() {
  const [assets, setAssets] = useState([]);
  const [message, setMessage] = useState("");
  const [editingAssetId, setEditingAssetId] = useState(null);
  const [editTitle, setEditTitle] = useState("");
  const [editLicenseType, setEditLicenseType] = useState("");

  async function loadAssets() {
    try {
      const response = await api.get("/assets");
      setAssets(response.data.assets);
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to load assets.");
    }
  }

  function startEdit(asset) {
    setEditingAssetId(asset.sampleId);
    setEditTitle(asset.title);
    setEditLicenseType(asset.licenseType);
    setMessage("");
  }

  function cancelEdit() {
    setEditingAssetId(null);
    setEditTitle("");
    setEditLicenseType("");
  }

  async function saveEdit(assetId) {
    try {
      await api.patch(`/assets/${assetId}`, {
        title: editTitle,
        licenseType: editLicenseType
      });

      setMessage("Asset updated successfully.");
      cancelEdit();
      loadAssets();
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to update asset.");
    }
  }

  async function handleDelete(assetId) {
    const confirmed = window.confirm("Delete this audio asset?");

    if (!confirmed) {
      return;
    }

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
  }, []);

  return (
    <main>
      <h1>My Audio Assets</h1>

      <p>
        <Link to="/dashboard">Back to Dashboard</Link>
      </p>

      {message && <p>{message}</p>}

      {assets.length === 0 ? (
        <p>No assets uploaded yet.</p>
      ) : (
        <section>
          {assets.map((asset) => (
            <article key={asset.sampleId}>
              {editingAssetId === asset.sampleId ? (
                <>
                  <h2>Edit Asset</h2>

                  <div>
                    <label>Title</label>
                    <input
                      type="text"
                      value={editTitle}
                      onChange={(event) => setEditTitle(event.target.value)}
                    />
                  </div>

                  <div>
                    <label>License Type</label>
                    <input
                      type="text"
                      value={editLicenseType}
                      onChange={(event) =>
                        setEditLicenseType(event.target.value)
                      }
                    />
                  </div>

                  <button onClick={() => saveEdit(asset.sampleId)}>
                    Save
                  </button>

                  <button onClick={cancelEdit}>
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <h2>{asset.title}</h2>

                  <audio
                    controls
                    src={`http://localhost:5000/${asset.filePath.replaceAll(
                      "\\",
                      "/"
                    )}`}
                  />

                  <p><strong>Sample ID:</strong> {asset.sampleId}</p>
                  <p><strong>SKU:</strong> {asset.stringSku}</p>
                  <p><strong>Original file:</strong> {asset.originalFilename}</p>
                  <p><strong>Duration:</strong> {asset.duration} seconds</p>
                  <p><strong>Sample rate:</strong> {asset.sampleRate} Hz</p>
                  <p><strong>Bit depth:</strong> {asset.bitDepth}</p>
                  <p><strong>License:</strong> {asset.licenseType}</p>
                  <p>
                    <strong>Uploaded:</strong>{" "}
                    {new Date(asset.createdAt).toLocaleString()}
                  </p>

                  <button onClick={() => startEdit(asset)}>
                    Edit
                  </button>

                  <button onClick={() => handleDelete(asset.sampleId)}>
                    Delete
                  </button>
                </>
              )}

              <hr />
            </article>
          ))}
        </section>
      )}
    </main>
  );
}

export default Assets;