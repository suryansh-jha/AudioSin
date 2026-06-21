import { Link, useNavigate } from "react-router-dom";

function Dashboard() {
  const navigate = useNavigate();

  const user = JSON.parse(localStorage.getItem("audiosin_user"));

  function logout() {
    localStorage.removeItem("audiosin_token");
    localStorage.removeItem("audiosin_user");
    navigate("/login");
  }

  return (
    <main>
      <h1>AudioSin Dashboard</h1>

      <section>
        <p><strong>Email:</strong> {user?.email}</p>
        <p><strong>Role:</strong> {user?.role || user?.userRole}</p>
      </section>

      <section>
        <h2>Actions</h2>

        <nav>
          <ul>
            <li><Link to="/upload">Upload Audio</Link></li>
            <li><Link to="/assets">My Assets</Link></li>
            <li><Link to="/search">Search Audio</Link></li>

            {(user?.role === "ADMIN" || user?.userRole === "ADMIN") && (
              <li><Link to="/admin">Admin Dashboard</Link></li>
            )}
          </ul>
        </nav>
      </section>

      <section>
        <h2>Demo Flow</h2>
        <ol>
          <li>Upload an audio file.</li>
          <li>Review extracted metadata.</li>
          <li>Audition the uploaded audio.</li>
          <li>Search/filter assets.</li>
          <li>Edit or delete assets.</li>
        </ol>
      </section>

      <button onClick={logout}>Logout</button>
    </main>
  );
}

export default Dashboard;