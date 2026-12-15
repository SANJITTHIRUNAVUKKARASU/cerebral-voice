import { ArrowDown, ArrowRight, Activity, ShieldCheck, Cpu } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BrandLogo } from '../components/BrandLogo';
import { ParticleBackground } from '../components/ParticleBackground';

export function LandingPage() {
  const isAuthed = Boolean(localStorage.getItem('cv_auth_token'));

  return (
    <div className="min-h-screen bg-[#A99E8E] text-[#2F2A24] relative overflow-x-hidden">
      <ParticleBackground />

      {/* Top Editorial Navigation */}
      <header className="relative z-10 max-w-7xl mx-auto px-6 lg:px-10 h-20 flex items-center justify-between gap-6">
        <Link to="/" className="flex items-center gap-3 group">
          <div className="p-1.5 rounded-xl bg-[#F7F6F1] border border-[#4A4238]/15 shadow-sm">
            <BrandLogo size="sm" />
          </div>
          <span className="font-heading font-semibold text-[15px] tracking-tight text-[#2F2A24] group-hover:text-[#71836B] transition-colors">
            CEREBRAL-VOICE
          </span>
        </Link>

        <nav className="hidden md:flex items-center gap-8 text-[13.5px] font-medium text-[#352F27]">
          <a href="#overview" className="hover:text-[#F7F6F1] transition-colors">
            Overview
          </a>
          <a href="#intelligence" className="hover:text-[#F7F6F1] transition-colors">
            Intelligence
          </a>
          <a href="#safety" className="hover:text-[#F7F6F1] transition-colors">
            Safety
          </a>
          <a href="#technology" className="hover:text-[#F7F6F1] transition-colors">
            Technology
          </a>
        </nav>

        <div className="flex items-center gap-3">
          {!isAuthed && (
            <Link
              to="/login"
              className="px-4 py-2 rounded-xl text-[13px] font-medium text-[#2F2A24] hover:bg-[#F7F6F1]/50 transition-colors"
            >
              Sign In
            </Link>
          )}
          <Link
            to="/dashboard"
            className="btn-sage px-4 py-2 text-[13px] inline-flex items-center gap-1.5"
          >
            Open Dashboard <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </header>

      {/* Full-Screen Editorial Hero Section */}
      <section
        id="overview"
        className="relative z-10 max-w-7xl mx-auto px-6 lg:px-10 pt-8 pb-16 lg:pt-12 lg:pb-24 grid lg:grid-cols-12 gap-10 lg:gap-12 items-center min-h-[calc(100vh-5rem)]"
      >
        <div className="lg:col-span-6 space-y-7 animate-fade-slide">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#F7F6F1]/85 border border-[#4A4238]/15 text-[11px] font-heading font-semibold uppercase tracking-[0.14em] text-[#71836B]">
            <span className="w-2 h-2 rounded-full bg-[#71836B]" />
            AI-POWERED VOICE INTELLIGENCE
          </div>

          <h1 className="font-editorial text-[44px] sm:text-[54px] lg:text-[62px] leading-[1.08] font-medium text-[#2F2A24]">
            Understanding the voice.
            <br />
            <span className="italic text-[#F7F6F1] drop-shadow-[0_2px_12px_rgba(47,42,36,0.18)]">
              Protecting the human.
            </span>
          </h1>

          <p className="text-[16px] sm:text-[17px] leading-relaxed text-[#352F27] max-w-xl">
            An intelligent voice analysis platform designed to identify emotional signals, detect distress and support
            responsible human intervention.
          </p>

          <div className="flex flex-wrap items-center gap-4 pt-1">
            <a
              href="#intelligence"
              className="btn-sage px-6 py-3 text-[13.5px] inline-flex items-center gap-2"
            >
              Explore Intelligence <ArrowRight className="w-4 h-4" />
            </a>
            <a
              href="#technology"
              className="btn-ivory px-6 py-3 text-[13.5px] inline-flex items-center gap-2"
            >
              Discover the Technology
            </a>
          </div>

          <div className="pt-8 flex items-center gap-3 text-[12px] text-[#4A4238] font-medium">
            <ArrowDown className="w-4 h-4 animate-bounce text-[#71836B]" />
            <span>Scroll to explore architecture &amp; safety kernel</span>
          </div>
        </div>

        {/* Dominant Commercial-Grade Product Image */}
        <div className="lg:col-span-6">
          <div className="relative rounded-3xl overflow-hidden bg-[#F7F6F1] p-3 shadow-[0_24px_60px_rgba(47,42,36,0.22)] border border-[#F7F6F1]/70 animate-hero-reveal">
            <img
              src="/hero-voice.jpg"
              alt="Minimalist architectural condenser microphone in warm daylight"
              className="w-full h-[380px] sm:h-[460px] lg:h-[520px] object-cover rounded-2xl"
            />
            <div className="absolute bottom-7 left-7 right-7 bg-[#F7F6F1]/92 backdrop-blur-md rounded-2xl px-5 py-3.5 border border-[#4A4238]/12 flex items-center justify-between gap-4">
              <div>
                <p className="font-heading text-[12px] font-semibold text-[#2F2A24]">
                  Real-Time Paralinguistic Telemetry
                </p>
                <p className="font-mono text-[11px] text-[#675E52]">
                  16 kHz Mono PCM16 · 1000 ms Sliding Window
                </p>
              </div>
              <span className="font-mono text-[11px] px-2.5 py-1 rounded-full bg-[#71836B] text-[#F7F6F1] font-semibold shrink-0">
                FAIL-CLOSED
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Intelligence & Safety Sections */}
      <section id="intelligence" className="relative z-10 max-w-7xl mx-auto px-6 lg:px-10 py-16">
        <div className="editorial-panel p-8 lg:p-12 space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#71836B] font-semibold">
              01 · Paralinguistic Intelligence
            </p>
            <h2 className="font-editorial text-[32px] sm:text-[38px] text-[#2F2A24] leading-tight">
              Acoustic emotion sensing beyond spoken words.
            </h2>
            <p className="text-[14.5px] text-[#4A4238]">
              CEREBRAL-VOICE analyzes vocal energy, pitch F0 harmonics, and 16-band Log-Mel contours every 500 ms—free
              from lexical bias across Indian English accents.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-6">
            <div id="safety" className="editorial-well p-6 space-y-2.5">
              <Activity className="w-5 h-5 text-[#71836B]" />
              <h3 className="font-heading font-semibold text-[16px] text-[#2F2A24]">Continuous Affect Tracking</h3>
              <p className="text-[13px] text-[#4A4238] leading-relaxed">
                Scores four validated vocal states—Calm, Stressed, Angry, and Distressed—alongside continuous Arousal
                and Valence trajectories.
              </p>
            </div>
            <div className="editorial-well p-6 space-y-2.5">
              <ShieldCheck className="w-5 h-5 text-[#71836B]" />
              <h3 className="font-heading font-semibold text-[16px] text-[#2F2A24]">Fail-Closed Safety Latch</h3>
              <p className="text-[13px] text-[#4A4238] leading-relaxed">
                When distress crosses the 0.75 arousal threshold with negative valence, PostgreSQL row-locks the session
                into HUMAN_REVIEW until an authorized supervisor intervenes.
              </p>
            </div>
            <div id="technology" className="editorial-well p-6 space-y-2.5">
              <Cpu className="w-5 h-5 text-[#71836B]" />
              <h3 className="font-heading font-semibold text-[16px] text-[#2F2A24]">38-Dim Acoustic MLP</h3>
              <p className="text-[13px] text-[#4A4238] leading-relaxed">
                Trained on speaker-disjoint CREMA-D and RAVDESS corpora for low-latency CPU inference over WebSocket and
                asynchronous Redis WAV pipelines.
              </p>
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-4 border-t border-[#4A4238]/12">
            <p className="text-[13px] text-[#4A4238]">
              Ready to inspect live microphone streams, WAV batch uploads, and session forensics?
            </p>
            <Link to="/dashboard" className="btn-sage px-5 py-2.5 text-[13px] inline-flex items-center gap-2">
              Open Operations Dashboard <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
