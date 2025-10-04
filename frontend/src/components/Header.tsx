import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import Logo from '@/components/Logo';

interface HeaderProps {
  showAuth?: boolean;
  user?: { name: string } | null;
  onLogout?: () => void;
}

const Header = ({ showAuth = true, user, onLogout }: HeaderProps) => {
  return (
    <header className="sticky top-0 z-50 bg-glassmorphism border-b border-cyber-teal/20 backdrop-blur-md">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <Logo size="md" />

          <div className="flex items-center space-x-6">
            <nav className="hidden md:flex items-center space-x-6">
              <a href="#features" className="text-off-white/80 hover:text-cyber-teal transition-colors duration-300 hover-underline">
                Features
              </a>
              <a href="#pricing" className="text-off-white/80 hover:text-cyber-teal transition-colors duration-300 hover-underline">
                Pricing
              </a>
              <a href="#how-it-works" className="text-off-white/80 hover:text-cyber-teal transition-colors duration-300 hover-underline">
                How It Works
              </a>
            </nav>

            <div className="flex items-center space-x-4">
              {showAuth && (
                <>
                  {user ? (
                    <div className="flex items-center space-x-4">
                      <span className="text-sm text-off-white/70">
                        Welcome, {user.name}
                      </span>
                      <Button
                        variant="outline"
                        onClick={onLogout}
                        className="border-cyber-teal text-cyber-teal hover:bg-cyber-teal hover:text-cosmic-navy rounded-full hover-glow"
                      >
                        Logout
                      </Button>
                    </div>
                  ) : (
                    <div className="flex items-center space-x-4">
                      <Link to="/auth/login">
                        <Button
                          variant="ghost"
                          className="text-off-white/80 hover:text-cyber-teal rounded-full hover-underline"
                        >
                          Login
                        </Button>
                      </Link>
                      <Link to="/auth/register">
                        <Button
                          className="bg-electric-amethyst hover:bg-electric-amethyst/90 text-white border-0 rounded-full hover-lift hover-glow hover-shimmer"
                        >
                          Get Started
                        </Button>
                      </Link>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
