import { Link } from 'react-router-dom';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/theme-toggle';
import Logo from '@/components/Logo';

interface HeaderProps {
  showAuth?: boolean;
  user?: { name: string } | null;
  onLogout?: () => void;
}

const Header = ({ showAuth = true, user, onLogout }: HeaderProps) => {
  return (
    <header className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60 sticky top-0 z-50">
      <div className="container mx-auto px-4 py-4">
        <div className="flex items-center justify-between">
          <Logo size="md" />

          <div className="flex items-center space-x-4">
            <ThemeToggle />

            {showAuth && (
              <>
                {user ? (
                  <div className="flex items-center space-x-4">
                    <span className="text-sm text-muted-foreground">
                      Welcome, {user.name}
                    </span>
                    <Button variant="outline" onClick={onLogout}>
                      Logout
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center space-x-4">
                    <Link to="/auth/login">
                      <Button variant="ghost">Login</Button>
                    </Link>
                    <Link to="/auth/register">
                      <Button>Get Started</Button>
                    </Link>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </header>
  );
};

export default Header;
