import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/api";

function Assets() {
    const [assets, setAssets] = useState([]);
    const [message, setMessage] = useState("");

    async function loadAssets() {
        try {
            const response = await api.get("/assets");
            setAssets(response.data.assets);
        } catch (err) {
            setMessage(err.response?.data?.message || "Failed to load assets.");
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
                            <h2>{asset.title}</h2>

                            <audio
                                controls
                                src={`http://localhost:5000/${asset.filePath.replaceAll("\\", "/")}`}
                            />

                            <p><strong>SKU:</strong> {asset.stringSku}</p>
                            <p><strong>Original file:</strong> {asset.originalFilename}</p>
                            <p><strong>Duration:</strong> {asset.duration} seconds</p>
                            <p><strong>Sample rate:</strong> {asset.sampleRate} Hz</p>
                            <p><strong>Bit depth:</strong> {asset.bitDepth}</p>
                            <p><strong>License:</strong> {asset.licenseType}</p>
                            <p><strong>Uploaded:</strong> {new Date(asset.createdAt).toLocaleString()}</p>

                            <button onClick={() => handleDelete(asset.sampleId)}>
                                Delete
                            </button>

                            <hr />
                        </article>
                    ))}
                </section>
            )}
        </main>
    );
}

export default Assets;