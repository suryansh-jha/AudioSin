import { Link, useLocation, useNavigate } from "react-router-dom";
import {
    LayoutDashboard,
    Music,
    Search,
    Upload,
    UserCheck,
    LogOut,
    CirclePlay
} from "lucide-react";

function AppShell({ children }) {
    const location = useLocation();
    const navigate = useNavigate();

    const user = JSON.parse(localStorage.getItem("audiosin_user"));

    const role = user?.role || user?.userRole;

    function logout() {
        localStorage.removeItem("audiosin_token");
        localStorage.removeItem("audiosin_user");
        navigate("/login");
    }

    function isActive(path) {
        return location.pathname === path;
    }

    const navItemClass = (path) =>
        `w-full flex items-center gap-3 px-5 py-3 transition-colors text-left border-l-4 hover:bg-neutral-900 ${isActive(path)
            ? "border-brand-green bg-brand-green/[0.04] text-brand-cyan"
            : "border-transparent text-on-surface-variant hover:text-white"
        }`;

    return (
        <div className="min-h-screen bg-brand-dark text-on-surface font-sans flex">
            <aside className="w-[220px] bg-brand-surface border-r border-outline-variant flex flex-col shrink-0">
                <div className="p-5 border-b border-outline-variant">
                    <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                        <CirclePlay className="w-5 h-5 text-brand-green" />
                        AudioSin
                    </h1>

                    <p className="font-mono text-[10px] text-on-surface-variant uppercase tracking-widest mt-1">
                        Pro Audio CMS
                    </p>
                </div>

                <nav className="flex-1 pt-4 space-y-1 font-mono text-[11px] font-semibold tracking-wider">
                    <Link to="/dashboard" className={navItemClass("/dashboard")}>
                        <LayoutDashboard className="w-4 h-4" />
                        <span>DASHBOARD</span>
                    </Link>

                    <Link to="/assets" className={navItemClass("/assets")}>
                        <Music className="w-4 h-4" />
                        <span>LIBRARY</span>
                    </Link>

                    <Link to="/search" className={navItemClass("/search")}>
                        <Search className="w-4 h-4" />
                        <span>SEARCH</span>
                    </Link>

                    <Link to="/upload" className={navItemClass("/upload")}>
                        <Upload className="w-4 h-4" />
                        <span>UPLOAD</span>
                    </Link>

                    {role === "ADMIN" && (
                        <Link to="/admin" className={navItemClass("/admin")}>
                            <UserCheck className="w-4 h-4" />
                            <span>ADMIN PANEL</span>
                        </Link>
                    )}
                </nav>

                <div className="p-4 border-t border-outline-variant space-y-3 bg-brand-dark/40">
                    <div className="flex items-center gap-3">
                        <div className="w-8 h-8 rounded-full bg-brand-green text-brand-dark flex items-center justify-center font-bold text-xs">
                            {user?.email?.slice(0, 2).toUpperCase() || "AS"}
                        </div>

                        <div className="overflow-hidden">
                            <p className="text-xs font-bold text-white truncate">
                                {user?.email || "Unknown user"}
                            </p>
                            <p className="font-mono text-[9.5px] text-brand-green tracking-wide truncate">
                                {role || "CONTRIBUTOR"}
                            </p>
                        </div>
                    </div>

                    <button
                        onClick={logout}
                        className="w-full flex items-center justify-center gap-2 py-2 font-mono text-[10px] text-on-surface-variant hover:text-red-500 border border-outline-variant rounded transition-colors bg-brand-dark hover:bg-red-500/5"
                    >
                        <LogOut className="w-3.5 h-3.5" />
                        LOG OUT
                    </button>
                </div>
            </aside>

            <main className="flex-1 min-h-screen bg-brand-darker daw-grid overflow-y-auto">
                <header className="h-16 border-b border-outline-variant bg-brand-surface flex justify-between items-center px-6">
                    <div>
                        <p className="font-mono text-[10px] text-brand-green uppercase tracking-widest">
                            SYNC_OK
                        </p>
                        <p className="text-xs text-on-surface-variant">
                            Audio asset management workspace
                        </p>
                    </div>

                    <div className="font-mono text-[10px] text-on-surface-variant">
                        LOCALHOST NODE / PORT 5173
                    </div>
                </header>

                <div className="p-6 pb-20 max-w-7xl mx-auto w-full">
                    {children}
                </div>
            </main>
        </div>
    );
}

export default AppShell;