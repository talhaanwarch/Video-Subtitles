# Frontend Features

This file details the implemented and planned features specific to the React Frontend component. It focuses on UI/UX, state management, and API integrations. Features are listed with status, dependencies (components/pages/libs), acceptance criteria, and links.

Status legend:
- **Done**: Implemented, tested, stable.
- **In Progress**: Under development.
- **Planned**: Scheduled.
- **Backlog**: Conceptual.

## Implemented Features

| Feature | Description | Dependencies | Acceptance Criteria | Status | Links |
|---------|-------------|--------------|---------------------|--------|-------|
| Authentication UI | Pages for landing, login, register with form validation and auth state management. | pages/LandingPage.tsx, LoginPage.tsx, RegisterPage.tsx, store/auth.ts, React Hook Form, Zod | - Register: Email/password/name fields, validation (min length, email format).<br>- Login: Email/password, error toasts for failures.<br>- ProtectedRoute: Redirect to login if unauth.<br>- Persistent state with localStorage.<br>- Success: Token stored, redirect to dashboard. | Done | [README - Authentication](frontend/README.md#authentication), [auth.ts](frontend/src/store/auth.ts) |
| Media Upload Form | Drag-and-drop interface for video/audio files with metadata and config selection. | components/dashboard/VideoUploadForm.tsx, lib/api.ts, React Dropzone | - Supports drag/drop or click to select.<br>- File validation: Type (video/audio), size <100MB.<br>- Preview: Icon, name, size.<br>- Config: Language select (50+), toggle vocal sep/LLM/translation, model choice.<br>- Progress bar for upload.<br>- Error handling: Invalid file toasts. | Done | [README - Media Processing](frontend/README.md#media-processing), [Upload Form](frontend/src/components/dashboard/VideoUploadForm.tsx) |
| Dashboard & History | Main page with analytics summary, processing history list, and video items. | pages/DashboardPage.tsx, components/dashboard/AnalyticsSummary.tsx, ProcessingHistory.tsx, VideoItem.tsx, React Query | - Analytics: Cards for totals (videos, duration, size).<br>- History: Table/list of videos with status, progress, artifacts.<br>- VideoItem: Expandable for details/downloads.<br>- Auto-poll for updates (every 5s).<br>- Empty state if no videos. | Done | [README - Dashboard](frontend/README.md#dashboard), [Dashboard Page](frontend/src/pages/DashboardPage.tsx) |
| Artifact Download UI | Dropdown selector for generated files with signed URL downloads. | components/dashboard/VideoItem.tsx, lib/api.ts | - List artifacts (type, size, time).<br>- Click to get URL and download.<br>- Loading spinner, error if not ready (poll).<br>- Multiple formats (SRT, MP4 etc.).<br>- Secure: Uses backend signed URLs. | Done | [README - Artifact Downloads](frontend/README.md#dashboard), [VideoItem](frontend/src/components/dashboard/VideoItem.tsx) |
| API Integration & State | Axios client for backend calls, caching with React Query, global auth store. | lib/api.ts, lib/queryClient.ts, store/auth.ts, @tanstack/react-query, axios, zustand | - Interceptors: Auto-add token, refresh on 401.<br>- Queries: Cached status/list, optimistic updates.<br>- Mutations: Upload with progress.<br>- Error boundaries/toasts.<br>- Offline detection. | Done | [README - API Integration](frontend/README.md#api-integration), [queryClient.ts](frontend/src/lib/queryClient.ts) |
| Responsive & Accessible Design | Mobile-first layout, ARIA labels, keyboard nav, touch support. | Tailwind CSS, shadcn/ui, lucide-react icons | - Breakpoints: Mobile/tablet/desktop.<br>- Accessibility: Screen reader compatible, contrast ratios.<br>- Touch: Large buttons, swipe for history.<br>- Dark mode toggle (future, but base ready). | Done | [README - Responsive Design](frontend/README.md#responsive-design), [ui/button.tsx](frontend/src/components/ui/button.tsx) |
| UI Components Library | Reusable shadcn/ui components: buttons, forms, cards, progress, selects. | components/ui/, shadcn/ui, Tailwind | - Button: Variants (primary/destructive).<br>- Forms: Inputs with validation labels.<br>- Progress: Linear for upload/status.<br>- Cards: For analytics/history items.<br>- Consistent theming. | Done | [README - UI Components](frontend/README.md#ui-components), [ui/ folder](frontend/src/components/ui/) |

## Planned Features

| Feature | Description | Dependencies | Acceptance Criteria | Status | Links/Notes |
|---------|-------------|--------------|---------------------|--------|-------------|
| Dark Mode Theme | User-selectable dark/light mode with system preference. | Tailwind dark class, next-themes or zustand store | - Toggle switch in settings.<br>- Persists in localStorage.<br>- All components adapt (colors, backgrounds).<br>- Accessibility: Reduced motion option. | Planned | Extend Tailwind config; Q1 2026 |
| Offline Upload Queue | Queue uploads when offline, sync on reconnect. | Service workers, IndexedDB, react-query offline | - Background sync with Workbox.<br>- Queue in local storage.<br>- Toast on reconnect success.<br>- Handle conflicts (e.g., expired token). | Planned | New lib/offline.ts; Q2 2026 |
| Advanced Search & Filters | Filter history by date/status/lang, search titles. | ProcessingHistory.tsx, React Query params | - Search bar with debounce.<br>- Filters: Dropdowns for status/date range.<br>- Backend supports query params.<br>- Results update in real-time. | Planned | Update [API lib](frontend/src/lib/api.ts); Depends on backend filters |
| Notifications System | In-app toasts and browser push for processing complete. | react-hot-toast, web-push API | - Toasts for uploads/errors.<br>- Push for long jobs (opt-in).<br>- Permission prompt.<br>- Clear on view. | Backlog | Integrate with WebSockets (planned backend) |
| PWA Support | Installable app with offline manifest, service worker. | Vite PWA plugin, manifest.json | - Add to home screen.<br>- Offline landing page.<br>- Cached assets for speed. | Backlog | Vite config update; Mobile focus |

## Dependencies Overview

- **Core**: react 18, typescript, vite, tailwindcss, shadcn/ui.
- **State/Forms**: zustand, @tanstack/react-query, react-hook-form, zod.
- **UI/Utils**: lucide-react (icons), clsx (classes), react-dropzone.
- **Dev**: eslint, prettier, vite-tsconfig-paths.

See [package.json](frontend/package.json). Vite for build/dev, Tailwind for styling.

## Acceptance Criteria Guidelines

- All features: Storybook for components, Cypress/Jest for tests (>80% coverage).
- Performance: Bundle <1MB gzipped, Lighthouse score >90.
- UX: Responsive on devices, a11y audits pass.
- Docs: Update README for new pages/components.

Track in GitHub Issues. See [Contributing](frontend/README.md#contributing).

---
*Last Updated: 2025-09-13*