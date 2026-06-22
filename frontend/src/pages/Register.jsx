import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { CirclePlay, LockKeyhole, Mail, UserPlus } from "lucide-react";
import api from "../api/api";

function Register() {
  const navigate = useNavigate();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setMessage("");

    try {
      await api.post("/auth/register", {
        email,
        password
      });

      setMessage("Contributor profile created. Redirecting to login...");

      setTimeout(() => {
        navigate("/login");
      }, 900);
    } catch (err) {
      setError(err.response?.data?.message || "Registration failed.");
    }
  }

  return (
    <main className="min-h-screen bg-brand-darker daw-grid flex items-center justify-center p-6">
      <section className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-2 bg-brand-surface border border-outline-variant rounded-2xl overflow-hidden shadow-2xl">
        <div className="p-8 lg:p-10">
          <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest mb-2">
            Contributor Enrollment
          </p>

          <h2 className="text-2xl font-bold text-white mb-6">
            Create AudioSin Profile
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
                  placeholder="contributor@example.com"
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
                  placeholder="Minimum 8 characters"
                />
              </div>
            </div>

            {error && (
              <div className="bg-red-500/10 border border-red-500/30 rounded-lg p-3 font-mono text-xs text-red-400">
                {error}
              </div>
            )}

            {message && (
              <div className="bg-brand-green/10 border border-brand-green/30 rounded-lg p-3 font-mono text-xs text-brand-green">
                {message}
              </div>
            )}

            <button
              type="submit"
              className="w-full bg-brand-green text-brand-dark font-mono text-xs font-bold tracking-widest px-5 py-3 rounded-lg hover:bg-brand-green/90 flex items-center justify-center gap-2"
            >
              <UserPlus className="w-4 h-4" />
              CREATE CONTRIBUTOR PROFILE
            </button>
          </form>

          <p className="text-sm text-on-surface-variant mt-6">
            Already registered?{" "}
            <Link to="/login" className="text-brand-green hover:underline">
              Return to access node
            </Link>
          </p>
        </div>

        <div className="p-8 lg:p-10 bg-brand-dark border-l border-outline-variant relative overflow-hidden">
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
                    Community Sound Exchange
                  </p>
                </div>
              </div>

              <h2 className="text-3xl font-bold text-white leading-tight">
                Contribute sounds to the catalogue.
              </h2>

              <p className="text-sm text-on-surface-variant mt-3 max-w-md">
                Registered contributors can upload sounds, extract technical
                metadata, and make assets discoverable to producers through the
                shared search catalogue.
              </p>
            </div>

            <div className="space-y-3">
              {[
                "Public registration creates CONTRIBUTOR accounts only.",
                "Admin permissions are controlled server-side.",
                "Uploaded assets remain manageable by their owner.",
                "Community discovery is available through Search."
              ].map((item) => (
                <div
                  key={item}
                  className="bg-brand-surface border border-outline-variant rounded-lg p-3 text-sm text-on-surface-variant"
                >
                  {item}
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

export default Register;