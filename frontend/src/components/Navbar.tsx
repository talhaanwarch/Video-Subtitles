import { Link, useNavigate } from 'react-router-dom';
import { APP_NAME } from '@/lib/config';
import { useAuth } from '@/hooks/useAuth';

export default function Navbar() {
  const { user, token, logout } = useAuth();
  const navigate = useNavigate();
  return (
    <header className="border-b border-gray-200 bg-white/70 backdrop-blur dark:border-gray-800 dark:bg-zinc-900/70">
      <div className="container-narrow flex h-16 items-center justify-between">
        <Link to="/" className="flex items-center gap-2 text-lg font-semibold">
          <span className="inline-flex h-8 w-8 items-center justify-center rounded bg-brand text-white">VS</span>
          <span>{APP_NAME}</span>
        </Link>
        <nav className="flex items-center gap-3">
          <Link to="/" className="text-sm text-gray-600 hover:text-gray-900 dark:text-gray-300 dark:hover:text-white">Features</Link>
          {token ? (
            <>
              <span className="text-sm text-gray-600 dark:text-gray-300">{user?.name || user?.email}</span>
              <button
                onClick={async () => { await logout(); navigate('/'); }}
                className="btn px-3 py-1 text-sm"
              >Logout</button>
            </>
          ) : (
            <>
              <Link to="/auth/login" className="text-sm">Login</Link>
              <Link to="/auth/register" className="btn text-sm">Sign Up</Link>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}


