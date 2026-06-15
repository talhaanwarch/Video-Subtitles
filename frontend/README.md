# Video Subtitles Frontend

A modern, responsive React frontend application for the Video Subtitles AI-powered subtitle generation system.

## 🚀 Features

- **Modern UI**: Built with React 18, TypeScript, and Tailwind CSS
- **Authentication**: Secure user registration and login
- **Media Upload**: Drag-and-drop upload supporting both video and audio files with validation
- **Language Selection**: Choose input language for transcription and output language for translation
- **Context-Aware Processing**: Add custom context to guide AI summarization
- **Real-time Processing**: Live progress tracking for media processing
- **Analytics Dashboard**: Comprehensive analytics and processing history
- **Responsive Design**: Works seamlessly on desktop, tablet, and mobile devices
- **Accessibility**: ARIA labels, keyboard navigation, and tooltips for better UX

## 🛠️ Technology Stack

- **Framework**: React 18 with Vite
- **Language**: TypeScript
- **Styling**: Tailwind CSS with shadcn/ui components
- **State Management**: Zustand for global state, React Query for server state
- **Forms**: React Hook Form with Zod validation
- **HTTP Client**: Axios
- **Routing**: React Router DOM

## 📋 Prerequisites

- Node.js 18+
- npm or yarn

## 🚀 Quick Start

### 1. Install Dependencies

```bash
cd frontend
npm install
```

### 2. Environment Configuration

Create a `.env` file in the frontend directory:

```env
# Backend API URL
VITE_API_URL=http://localhost:4000

# Supabase Configuration (for OAuth - optional, required only for Google login)
VITE_SUPABASE_URL=https://your-project.supabase.co
VITE_SUPABASE_ANON_KEY=your-supabase-anon-key
```

**Note:** The Supabase configuration is only required if you want to enable Google OAuth login. For basic email/password authentication, only `VITE_API_URL` is needed.

For detailed Google OAuth setup instructions, see [docs/GOOGLE_AUTH_SETUP.md](../docs/GOOGLE_AUTH_SETUP.md)

### 3. Start the Backend Server

In a separate terminal, start the Node.js backend server:

```bash
cd backend
npm install
npm run dev
```

The backend API will be available at `http://localhost:4000`

### 4. Start the Python AI Core (for video processing)

In another terminal, start the Python AI core:

```bash
cd app
pip install -r requirements.txt
python main.py
```

The AI core will be available at `http://localhost:8000`

### 5. Start the Frontend Development Server

```bash
cd frontend
npm run dev
```

The frontend will be available at `http://localhost:5173`

## 📁 Project Structure

```
frontend/
├── src/
│   ├── components/
│   │   ├── ui/                    # Reusable UI components (shadcn/ui)
│   │   └── dashboard/            # Dashboard-specific components
│   │       ├── AnalyticsSummary.tsx
│   │       ├── VideoUploadForm.tsx
│   │       ├── ProcessingHistory.tsx
│   │       └── VideoItem.tsx     # Individual video item renderer with artifact downloads
│   ├── pages/                    # Page components
│   │   ├── LandingPage.tsx
│   │   ├── LoginPage.tsx
│   │   ├── RegisterPage.tsx
│   │   └── DashboardPage.tsx
│   ├── lib/                      # Utility libraries
│   │   ├── api.ts               # Axios configuration
│   │   ├── queryClient.ts       # React Query configuration
│   │   └── utils.ts             # Utility functions
│   ├── store/                   # State management
│   │   └── auth.ts              # Authentication store (Zustand)
│   ├── App.tsx                  # Main application component
│   ├── main.tsx                 # Application entry point
│   └── index.css                # Global styles
├── .env                         # Environment variables
├── tailwind.config.js           # Tailwind CSS configuration
├── tsconfig.json               # TypeScript configuration
└── package.json                # Dependencies and scripts
```

## 🔧 Available Scripts

- `npm run dev` - Start development server
- `npm run build` - Build for production
- `npm run preview` - Preview production build
- `npm run lint` - Run ESLint

## 🎯 Key Features

### Authentication
- User registration and login with email/password
- **Google OAuth** - Sign in with Google account
- JWT token-based authentication
- Protected routes with automatic redirects
- Persistent login state
- Seamless token exchange for OAuth users

### Media Processing
- **Upload Form**: Supports both video and audio file uploads with metadata
- **File Validation**: Client-side validation for file type, size (max 100MB), and format
- **File Preview**: Visual preview with file type icons and size information
- **Language Selection**: Choose from 50+ supported languages for input and output
- **Context Input**: Optional context field with tooltip for guided summarization
- **Configuration Options**:
  - Vocal separation toggle
  - Whisper model selection (Base, Small, Medium, Large-v3)
  - LLM enhancement toggle
  - Translation with language selection
- **Progress Tracking**: Real-time upload and processing progress
- **Error Handling**: Comprehensive error messages and retry mechanisms

### Dashboard
- **Analytics Summary**: Key metrics display (total videos, duration, file size, artifacts)
- **Processing History**: List of all uploaded videos with status indicators
- **Real-time Updates**: Automatic status updates for processing videos
- **Artifact Downloads**: Enhanced dropdown selector for all generated artifacts (SRT, JSON, video clips, etc.). Select from a list showing artifact type, file size, and creation time. Downloads use signed URLs for secure access. Handles loading states, errors (e.g., "Artifact not ready yet"), and polling for new artifacts.

### Responsive Design
- Mobile-first approach
- Adaptive layouts for all screen sizes
- Touch-friendly interactions
- Optimized for performance

## 🔌 API Integration

The frontend integrates with the Video Subtitles API endpoints:

### Authentication
- `POST /auth/register` - User registration
- `POST /auth/login` - User login
- `POST /auth/oauth/callback` - OAuth callback (Google, etc.)
- `POST /auth/logout` - User logout
- `GET /auth/me` - Get current user

### Video Processing
- `POST /video/upload` - Upload video for processing
- `GET /video/status/:videoId` - Check processing status (includes artifacts list)
- `GET /video/list` - List user's videos
- `GET /video/artifacts` - Paginated videos with artifacts
- `GET /video/artifact/:id/url` - Get artifact download URL

### Analytics
- `GET /analytics/summary` - Analytics summary
- `GET /analytics` - Full analytics data

## 🎨 UI Components

The application uses shadcn/ui components with custom styling:

- **Button**: Customizable button component with variants
- **Form Elements**: Input, textarea, select with validation
- **Cards**: Information display containers
- **Progress Bars**: Upload and processing progress indicators
- **Icons**: Lucide React icons throughout the application

## 🔒 Security Features

- JWT token storage in localStorage
- Automatic token refresh handling
- Secure API communication
- Input validation and sanitization
- Protected routes with authentication guards

## 📱 Mobile Optimization

- Responsive grid layouts
- Touch-friendly button sizes
- Optimized form inputs for mobile
- Swipe gestures support
- Mobile-specific navigation patterns

## 🧪 Testing

The frontend is designed to work with the actual backend API for development and testing. The backend provides:

- Realistic API responses
- Simulated processing delays
- Mock data generation
- Error scenario testing

For end-to-end testing, refer to the `tests/` directory in the project root, including `test_e2e_workflow.py` for full pipeline validation and `minimal_test.md` for quick setup.

## 🚀 Production Deployment

1. Build the application:
```bash
npm run dev
```

2. The `dist` folder contains the production-ready files

3. Configure the production API URL in environment variables

4. Deploy to your preferred hosting platform (Vercel, Netlify, etc.)

## 🤝 Contributing

1. Follow the existing code style and structure
2. Use TypeScript for all new code
3. Add proper error handling
4. Test with the mock API server
5. Ensure responsive design works on all devices

## 📄 License

Released under the MIT License. See the [root LICENSE](../LICENSE) for details.

---

Built with ❤️ using React, TypeScript, and modern web technologies.
