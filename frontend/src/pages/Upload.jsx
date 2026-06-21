import { useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/api";

function Upload() {
  const [title, setTitle] = useState("");
  const [audioFile, setAudioFile] = useState(null);
  const [message, setMessage] = useState("");
  const [uploadedAsset, setUploadedAsset] = useState(null);

  async function handleSubmit(event) {
    event.preventDefault();
    setMessage("");
    setUploadedAsset(null);

    if (!title || !audioFile) {
      setMessage("Title and audio file are required.");
      return;
    }

    const formData = new FormData();
    formData.append("title", title);
    formData.append("audio", audioFile);

    try {
      const response = await api.post("/assets/upload", formData, {
        headers: {
          "Content-Type": "multipart/form-data"
        }
      });

      setMessage(response.data.message);
      setUploadedAsset(response.data.asset);
      setTitle("");
      setAudioFile(null);
    } catch (err) {
      setMessage(err.response?.data?.message || "Upload failed.");
    }
  }

  return (
    <main>
      <h1>Upload Audio</h1>

      <p>
        <Link to="/dashboard">Back to Dashboard</Link>
      </p>

      <form onSubmit={handleSubmit}>
        <div>
          <label>Asset Title</label>
          <input
            type="text"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
            placeholder="Example: Warehouse Kick"
          />
        </div>

        <div>
          <label>Audio File</label>
          <input
            type="file"
            accept=".mp3,.wav,.flac,.ogg,audio/*"
            onChange={(event) => setAudioFile(event.target.files[0])}
          />
        </div>

        <button type="submit">Upload</button>
      </form>

      {message && <p>{message}</p>}

      {uploadedAsset && (
        <section>
          <h2>Uploaded Asset</h2>
          <p><strong>SKU:</strong> {uploadedAsset.stringSku}</p>
          <p><strong>Title:</strong> {uploadedAsset.title}</p>
          <p><strong>Original file:</strong> {uploadedAsset.originalFilename}</p>
          <p><strong>Duration:</strong> {uploadedAsset.duration} seconds</p>
          <p><strong>Sample rate:</strong> {uploadedAsset.sampleRate} Hz</p>
          <p><strong>Bit depth:</strong> {uploadedAsset.bitDepth}</p>
          <p><strong>License:</strong> {uploadedAsset.licenseType}</p>
        </section>
      )}
    </main>
  );
}

export default Upload;