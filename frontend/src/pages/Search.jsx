import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/api";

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

      if (query) {
        params.append("query", query);
      }

      if (minDuration) {
        params.append("minDuration", minDuration);
      }

      if (maxDuration) {
        params.append("maxDuration", maxDuration);
      }

      const response = await api.get(`/assets/search?${params.toString()}`);

      setAssets(response.data.assets);

      if (response.data.assets.length === 0) {
        setMessage("No matching assets found.");
      }
    } catch (err) {
      setMessage(err.response?.data?.message || "Search failed.");
    }
  }

  return (
    <main>
      <h1>Search Audio Assets</h1>

      <p>
        <Link to="/dashboard">Back to Dashboard</Link>
      </p>

      <form onSubmit={handleSearch}>
        <div>
          <label>Search by title</label>
          <input
            type="text"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Example: birkin, kick, vocal"
          />
        </div>

        <div>
          <label>Minimum duration seconds</label>
          <input
            type="number"
            value={minDuration}
            onChange={(event) => setMinDuration(event.target.value)}
            placeholder="Example: 5"
          />
        </div>

        <div>
          <label>Maximum duration seconds</label>
          <input
            type="number"
            value={maxDuration}
            onChange={(event) => setMaxDuration(event.target.value)}
            placeholder="Example: 240"
          />
        </div>

        <button type="submit">Search</button>
      </form>

      {message && <p>{message}</p>}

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

            <hr />
          </article>
        ))}
      </section>
    </main>
  );
}

export default Search;