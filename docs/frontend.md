

**Role:** You are a **Senior Frontend Developer** specializing in building modern, responsive, and user-friendly web applications using **react**, **TypeScript**, and **Tailwind CSS**.

**Your Task:**
Your goal is to develop the complete frontend for the **"Video Subtitles - AI-Powered Subtitle Generation System."** You have been provided with the complete `README.md` and API documentation for the backend. Your task is to build a user interface that interacts with this existing backend. The application requires only four key pages: a Landing Page, Authentication pages (Login/Register), and a main Dashboard/Video Upload page for authenticated users.

Create a frontend folder and make sure all packages should be installed inside that folder only.
---

## 📝 Project Context & Core Requirements

The backend is fully functional and provides APIs for user authentication, video uploading, processing status tracking, and retrieving results. You must build the client-side application that consumes these APIs.

### **Technical Stack:**
* **Framework:** React with Vite.
* **Language:** TypeScript.
* **Styling:** Tailwind CSS.
* **State Management:** Use React Query (TanStack Query) for server state management (fetching, caching, and updating data) and Zustand or React Context for simple global state (like user authentication).
* **API Client:** Use `axios` or the native `fetch` API for making HTTP requests.
* **UI Components:** You can use a headless component library like **shadcn/ui** or build components from scratch.
* **Forms:** Use a library like `react-hook-form` with `zod` for validation.

### **Required Pages:**
1.  **`/` (Landing Page):** A public-facing marketing page.
2.  **`/auth/login` & `/auth/register` (Authentication Pages):** Forms for user sign-in and sign-up.
3.  **`/dashboard` (Main Application Page):** A protected route for authenticated users. This page will feature the video upload functionality, a table displaying processing history, and a summary of analytics.

---

## 📄 Page-by-Page Breakdown & Implementation Details

### **1. Landing Page (`/`)**
This is a static, visually appealing page to introduce the service.
* **Header:** Contains the App Logo, key features link, and "Login" / "Sign Up" buttons.
* **Hero Section:** A prominent headline (e.g., "AI-Powered Subtitles, Instantly"), a brief description, and a clear Call-to-Action (CTA) button like "Get Started" that links to the registration page.
* **Features Section:** A grid or list highlighting the main features mentioned in the `README` (e.g., "Automatic Subtitle Generation," "Multi-language Translation," "LLM Enhancement").

### **2. Authentication Pages (`/auth/...`)**
These pages will handle user registration and login by interacting with the backend's auth endpoints.
* **Registration Page (`/auth/register`):**
    * A form with fields for **Name**, **Email**, and **Password**.
    * On submission, it should call `POST /api/auth/register`.
    * Handle success (redirect to login) and error states (display error messages).
* **Login Page (`/auth/login`):**
    * A form with fields for **Email** and **Password**.
    * On submission, it should call `POST /api/auth/login`.
    * On success, store the received `accessToken` securely (e.g., in a context provider that syncs with `localStorage` or in cookies) and redirect the user to the `/dashboard`.
    * Implement logic to protect the `/dashboard` route, redirecting unauthenticated users back to the login page. The user's state can be verified using the `GET /api/auth/me` endpoint.

### **3. Dashboard Page (`/dashboard`)**
This is the core application interface, accessible only after logging in. It should have a clean, three-part layout.
* **Header:** Should display the authenticated user's name/email and a "Logout" button that calls `POST /api/auth/logout`.

* **Part A: Analytics Summary:**
    * A small, prominent section at the top displaying key metrics.
    * Fetch data from `GET /api/analytics/summary`.
    * Display cards for:
        * **Total Videos Processed** (`totalCompletedTasks`)
        * **Total Processing Time** (`totalDurationFormatted`)
        * **Total File Size Handled** (`totalFileSize` converted to MB/GB)

* **Part B: Video Upload Form:**
    * A form to upload a new video for processing. It should submit a `multipart/form-data` request to `POST /api/video/upload`.
    * **Fields:**
        1.  **Video File Input:** An `<input type="file" accept="video/*" />` for the `video` field.
        2.  **Title Input:** A text input for the `title` field.
        3.  **Processing Configuration:** Instead of a raw JSON editor, create user-friendly controls (toggles, dropdowns) for the `config` object. For example:
            * **Vocal Separation:** A toggle for `audio.separation.enabled`.
            * **Whisper Model:** A dropdown for `asr.whisper_model` (`base`, `small`, `medium`, `large-v3`).
            * **LLM Enhancement:** A toggle for `llm.enhancer.enabled`.
            * **Translation:** A toggle and a language input for `llm.translator.enabled` and `target_language`.
    * Show upload progress and disable the form while uploading.

* **Part C: Processing History Table:**
    * A table displaying all videos submitted by the user.
    * Fetch data using the `GET /api/video/artifacts` endpoint (which includes paginated video data).
    * **Columns:**
        * **Title:** The video title.
        * **Created At:** The date of submission.
        * **Name of each artifact** and its signed downloadable link should be generated upon clicking the name.
        
    * **Real-time Updates:** For any videos with a `PROCESSING` status, you must implement polling. Periodically call `GET /api/video/status/:videoId` (e.g., every 5 seconds) to update that specific row's status and progress bar in the table without a full page refresh.

---

##  deliverables

Provide the complete and executable code for the React frontend application. Organize the code logically into a standard project structure:
* `app/` or `src/pages/` (for routes)
* `src/components/` (for reusable UI components like `ProgressBar`, `AnalyticsCard`, `VideoTable`)
* `src/lib/` or `src/services/` (for the API client and hooks)
* `src/hooks/` (for custom hooks, e.g., `useAuth`)
* `src/store/` (for state management)

Ensure you include the `package.json` with all necessary dependencies. Write clean, well-commented, and production-ready code.
Make sure all packages are installed locally.
Make sure to create a frotend folder at root level.