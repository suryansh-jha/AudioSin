import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import api from "../api/api";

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
      setUsers(usersRes.data.users);
      setAssets(assetsRes.data.assets);
      setLogs(logsRes.data.logs);
    } catch (err) {
      setMessage(err.response?.data?.message || "Failed to load admin data.");
    }
  }

  useEffect(() => {
    loadAdminData();
  }, []);

  return (
    <main>
      <h1>Admin Dashboard</h1>

      <p>
        <Link to="/dashboard">Back to Dashboard</Link>
      </p>

      {message && <p>{message}</p>}

      {stats && (
        <section>
          <h2>System Statistics</h2>
          <p><strong>Users:</strong> {stats.userCount}</p>
          <p><strong>Assets:</strong> {stats.assetCount}</p>
          <p><strong>Logs:</strong> {stats.logCount}</p>
          <p><strong>Uploads:</strong> {stats.uploadCount}</p>
        </section>
      )}

      <section>
        <h2>Users</h2>

        {users.map((user) => (
          <article key={user.id}>
            <p><strong>Email:</strong> {user.email}</p>
            <p><strong>Role:</strong> {user.userRole}</p>
            <p><strong>Active:</strong> {String(user.isActive)}</p>
            <hr />
          </article>
        ))}
      </section>

      <section>
        <h2>Assets</h2>

        {assets.map((asset) => (
          <article key={asset.sampleId}>
            <h3>{asset.title}</h3>

            <audio
              controls
              src={`http://localhost:5000/${asset.filePath.replaceAll("\\", "/")}`}
            />

            <p><strong>SKU:</strong> {asset.stringSku}</p>
            <p><strong>Uploader:</strong> {asset.user?.email}</p>
            <p><strong>Duration:</strong> {asset.duration} seconds</p>
            <hr />
          </article>
        ))}
      </section>

      <section>
        <h2>Recent Logs</h2>

        {logs.map((log) => (
          <article key={log.logId}>
            <p><strong>Action:</strong> {log.actionType}</p>
            <p><strong>User:</strong> {log.user?.email}</p>
            <p><strong>Context:</strong> {log.activityContext}</p>
            <p><strong>Time:</strong> {new Date(log.timestamp).toLocaleString()}</p>
            <hr />
          </article>
        ))}
      </section>
    </main>
  );
}

export default Admin;