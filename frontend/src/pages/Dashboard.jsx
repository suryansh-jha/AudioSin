import { Link, useNavigate } from "react-router-dom";

function Dashboard() {
  const navigate = useNavigate();

  const user = JSON.parse(
    localStorage.getItem("audiosin_user")
  );

  function logout() {
    localStorage.removeItem("audiosin_token");
    localStorage.removeItem("audiosin_user");

    navigate("/login");
  }

  return (
    <main>
      <h1>AudioSin Dashboard</h1>

      <p>
        Logged in as:
        {" "}
        {user?.email}
      </p>

      <p>
        Role:
        {" "}
        {user?.userRole}
      </p>

      <nav>
        <ul>
          <li>
            <Link to="/upload">
              Upload Audio
            </Link>
          </li>

          <li>
            <Link to="/assets">
              My Assets
            </Link>
          </li>

          <li>
            <Link to="/search">
              Search
            </Link>
          </li>

          <li>
            <Link to="/admin">
              Admin
            </Link>
          </li>
        </ul>
      </nav>

      <button onClick={logout}>
        Logout
      </button>
    </main>
  );
}

export default Dashboard;