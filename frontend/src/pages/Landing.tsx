import { Link } from 'react-router-dom';
import Navbar from '@/components/Navbar';

const features = [
  { title: 'Automatic Subtitle Generation', desc: 'AI-powered speech-to-text using Whisper.' },
  { title: 'Vocal Separation', desc: 'Separate vocals from background music.' },
  { title: 'LLM Enhancement', desc: 'Improve subtitles using advanced LLMs.' },
  { title: 'Multi-language Translation', desc: 'Translate to many languages.' },
  { title: 'Flexible Output', desc: 'Soft or burned-in subtitles.' },
  { title: 'Real-time Progress', desc: 'Live tracking of your jobs.' },
];

export default function Landing() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-white to-gray-50 dark:from-zinc-950 dark:to-zinc-900">
      <Navbar />
      <main className="container-narrow py-16">
        <section className="text-center">
          <h1 className="mx-auto max-w-3xl text-4xl font-bold leading-tight md:text-5xl">
            AI-Powered Subtitles, Instantly
          </h1>
          <p className="mx-auto mt-4 max-w-2xl text-gray-600 dark:text-gray-300">
            Generate, enhance, translate, and render subtitles for your videos with a single upload.
          </p>
          <div className="mt-8 flex justify-center gap-3">
            <Link to="/auth/register" className="btn">Get Started</Link>
            <Link to="/auth/login" className="rounded-md border border-gray-300 px-4 py-2 dark:border-gray-700">I have an account</Link>
          </div>
        </section>

        <section className="mt-16 grid gap-4 sm:grid-cols-2 md:grid-cols-3">
          {features.map((f) => (
            <div key={f.title} className="card">
              <div className="text-lg font-semibold">{f.title}</div>
              <p className="mt-1 text-sm text-gray-600 dark:text-gray-300">{f.desc}</p>
            </div>
          ))}
        </section>

        <section className="mt-16 text-center">
          <Link to="/auth/register" className="btn">Start Free</Link>
        </section>
      </main>
    </div>
  );
}


