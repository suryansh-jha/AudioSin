import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LockKeyhole, Mail, CirclePlay } from "lucide-react";
import api from "../api/api";

function Login() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("test@example.com");
  const [password, setPassword] = useState("Password123");
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");

    try {
      const response = await api.post("/auth/login", {
        email,
        password
      });

      localStorage.setItem("audiosin_token", response.data.token);
      localStorage.setItem("audiosin_user", JSON.stringify(response.data.user));

      navigate("/dashboard");
    } catch (err) {
      setError(err.response?.data?.message || "Login failed.");
    }
  }

  return (
    <main className="min-h-screen bg-brand-darker daw-grid flex items-center justify-center p-6">
      <section className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 bg-brand-surface border border-outline-variant rounded-2xl overflow-hidden shadow-2xl">
        <div className="p-8 lg:p-10 bg-brand-dark border-r border-outline-variant relative overflow-hidden">
          <div className="absolute inset-0 waveform-grid-bg opacity-30" />

          <div className="relative space-y-8">
            <div>
              <div className="flex items-center gap-3 mb-4">
                <div className="w-10 h-10 rounded-xl bg-brand-green text-brand-dark flex items-center justify-center">
                  <CirclePlay className="w-6 h-6" />
                </div>

                <div>
                  <h1 className="text-2xl font-bold text-white">AudioSin</h1>
                  <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest">
                    Producer Asset Workspace
                  </p>
                </div>
              </div>

              <h2 className="text-3xl font-bold text-white leading-tight">
                Access your sound catalogue.
              </h2>

              <p className="text-sm text-on-surface-variant mt-3 max-w-md">
                Securely manage uploads, audition community sounds, extract
                metadata, and prepare assets for production workflows.
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3 font-mono text-[10px]">
              {[
                "JWT_AUTH",
                "RBAC_ACTIVE",
                "FFPROBE_READY",
                "AUDIO_NODE_OK"
              ].map((item) => (
                <div
                  key={item}
                  className="bg-brand-surface border border-outline-variant rounded-lg p-3 text-brand-green"
                >
                  {item}
                </div>
              ))}
            </div>

            <div className="bg-brand-surface/70 border border-outline-variant rounded-xl p-4">
              <p className="font-mono text-[10px] text-on-surface-variant uppercase tracking-widest mb-2">
                Demo Credentials
              </p>

              <p className="text-sm text-white">test@example.com</p>
              <p className="font-mono text-xs text-brand-green">Password123</p>
            </div>
          </div>
        </div>

        <div className="p-8 lg:p-10">
          <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest mb-2">
            Access Node
          </p>

          <h2 className="text-2xl font-bold text-white mb-6">
            Login to AudioSin
          </h2>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div>
              <label className="block font-mono text-[10px] text-on-surface-variant uppercase tracking-widest mb-2">
                Email Address
              </label>

              <div className="relative">
                <Mail className="absolute left-3 top-3.5 w-4 h-4 text-on-surface-variant" />
                <input
                  className="w-full bg-brand-dark border border-outline-variant rounded-lg pl-10 pr-4 py-3 text-white outline-none focus:border-brand-green"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                />
              </div>
            </div>

            <div>
              <label className="block font-mono text-[10px] text-on-surface-variant uppercase tracking-widest mb-2">
                Password
              </label>

              <div className="relative">
                <LockKeyhole className="absolute left-3 top-3.5 w-4 h-4 text-on-surface-variant" />
                <input
                  className="w-full bg-brand-dark border border-outline-variant rounded-lg pl-10 pr-4 py-3 text-white outline-none focus:border-brand-green"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </div>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 font-mono text-xs text-red-400">
                {error}
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-brand-green text-brand-dark font-mono text-xs font-bold tracking-widest px-5 py-3 rounded-lg hover:bg-brand-green/90"
            >
              ACCESS WORKSPACE
            </button>
          </form>

          <p className="text-sm text-on-surface-variant mt-6">
            No account?{" "}
            <Link to="/register" className="text-brand-green hover:underline">
              Create contributor profile
            </Link>
          </p>
        </div>
      </section>
    </main>
  );
}

export default Login;