import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { queryClient } from './lib/queryClient';
import './index.css'
import App from './App.tsx'

// Cloudflare Web Analytics (privacy-friendly, cookieless).
// Loads only when VITE_CF_BEACON_TOKEN is set, so forks/dev stay clean.
const cfBeaconToken = import.meta.env.VITE_CF_BEACON_TOKEN as string | undefined;
if (cfBeaconToken) {
  const beacon = document.createElement('script');
  beacon.defer = true;
  beacon.src = 'https://static.cloudflareinsights.com/beacon.min.js';
  beacon.setAttribute('data-cf-beacon', JSON.stringify({ token: cfBeaconToken }));
  document.head.appendChild(beacon);
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
      {/* React Query DevTools - Only show in development */}
      {import.meta.env.DEV && (
        <ReactQueryDevtools
          initialIsOpen={false}
        />
      )}
    </QueryClientProvider>
  </StrictMode>,
)
