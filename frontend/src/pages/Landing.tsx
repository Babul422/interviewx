import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuthStore } from '../store/authStore';
import { PATHS } from '../routes/paths';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { GoogleButton } from '../components/auth/GoogleButton';
import {
  CheckCircle2,
  ArrowRight,
  Eye,
  Code2,
  Terminal,
  Cpu,
  Mic,
  Check,
  BarChart3,
  Zap,
  ChevronRight,
  ShieldCheck
} from 'lucide-react';

const INTERVIEWERS = [
  {
    id: 'arjun',
    name: 'Arjun Verma',
    role: 'DSA & Algorithms Lead',
    company: 'Ex-Google Staff',
    avatar: '👨‍💻',
    accent: '#E9C77C',
    tagline: 'Deep dive into algorithmic bounds, amortized complexity, and optimal space-time tradeoffs.',
    topics: ['Dynamic Programming', 'Graph Theory', 'Trees & Tries', 'Sliding Window']
  },
  {
    id: 'tanya',
    name: 'Tanya Sen',
    role: 'Distributed Systems Architect',
    company: 'Ex-Amazon Principal',
    avatar: '👩‍💻',
    accent: '#CD2D37',
    tagline: 'Evaluates microservices, consensus protocols, caching layers, and high-throughput scale.',
    topics: ['CAP Theorem', 'Event-Driven Arch', 'Raft / Paxos', 'Sharding & Replication']
  },
  {
    id: 'samarth',
    name: 'Samarth Rao',
    role: 'Engineering Director & Systems',
    company: 'Ex-Microsoft Director',
    avatar: '🧑‍💼',
    accent: '#F5DDA5',
    tagline: 'Assesses leadership principles, architectural vision, STAR narratives, and technical depth.',
    topics: ['Cross-Functional Conflict', 'Delivery Ownership', 'STAR Framework', 'System Tradeoffs']
  },
  {
    id: 'vivan',
    name: 'Vivan Singhania',
    role: 'Bar-Raiser & Concurrency Lead',
    company: 'Ex-Meta Senior Staff',
    avatar: '👨‍🔬',
    accent: '#A855F7',
    tagline: 'Rigorous concurrency challenges, locking semantics, memory models, and distributed state.',
    topics: ['Deadlocks & Mutexes', 'Thread Pools', 'Lock-Free Queues', 'Memory Visibility']
  }
];

export const Landing: React.FC = () => {
  const { isAuthenticated } = useAuthStore();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'cpp' | 'python'>('cpp');

  return (
    <div className="min-h-screen bg-[#10090A] text-[#F7F0E9] flex flex-col selection:bg-crimson/30 selection:text-gold relative overflow-x-hidden">
      {/* Subtle Background Ambience & Grid */}
      <div className="fixed inset-0 bg-grid-pattern pointer-events-none opacity-60 z-0" />
      <div className="fixed top-[-100px] left-1/2 -translate-x-1/2 w-[900px] h-[500px] bg-gradient-to-b from-crimson/15 via-rose-950/10 to-transparent blur-[140px] pointer-events-none z-0" />
      <div className="fixed top-[20%] right-[-100px] w-[500px] h-[500px] bg-gold/5 blur-[150px] pointer-events-none z-0" />

      {/* Floating Header */}
      <Navbar />

      <main className="flex-1 relative z-10 space-y-28 pb-20">
        {/* ======================================================== */}
        {/* HERO SECTION — 2 COLUMN EDITORIAL COMPOSITION            */}
        {/* ======================================================== */}
        <section className="max-w-7xl mx-auto px-6 sm:px-10 pt-12 lg:pt-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
            
            {/* LEFT COLUMN: Editorial Headline & Value Prop (~52%) */}
            <div className="lg:col-span-6 space-y-7">
              {/* Top Pill */}
              <div className="inline-flex items-center gap-2.5 px-4 py-1.5 rounded-full bg-surface-elevated/90 border border-surface-borderLight text-xs font-mono text-muted-light shadow-sm">
                <span className="w-2 h-2 rounded-full bg-gold animate-pulse" />
                <span>Spoken interviews · Live DSA coding · Honest feedback</span>
              </div>

              {/* Large Editorial Headline with 3D Glowing Radiant Orb */}
              <h1 className="text-4xl sm:text-5xl lg:text-6xl font-serif font-bold text-ivory tracking-tight leading-[1.12]">
                Face your <br />
                interview{' '}
                <span className="inline-flex items-center justify-center w-8 h-8 sm:w-10 sm:h-10 mx-2 rounded-full bg-gradient-to-tr from-[#B45309] via-[#F59E0B] to-[#FEF3C7] shadow-[0_0_32px_rgba(245,158,11,0.85)] border border-[#FDE68A]/70 align-middle transform -translate-y-1 relative">
                  <span className="w-2 h-2 rounded-full bg-white/80 absolute top-1.5 left-2 blur-[0.5px]" />
                </span>
                <br />
                <span className="font-serif italic font-normal text-transparent bg-clip-text bg-gradient-to-r from-[#F5DDA5] via-[#E9C77C] to-[#F5DDA5]">
                  before it&apos;s real.
                </span>
              </h1>

              {/* Supporting Muted Paragraph */}
              <p className="text-base sm:text-lg text-[#BCAAA6] leading-relaxed max-w-xl font-sans">
                Spoken mock interviews with AI interviewers. Solve DSA problems on a shared editor,
                defend every line of your resume, take on behavioral questions, and read exactly what to fix.
              </p>

              {/* CTA Section: Prominent Full-Width Google Sign-in */}
              <div className="space-y-4 pt-2">
                <div className="max-w-md">
                  {isAuthenticated ? (
                    <Link to={PATHS.DASHBOARD}>
                      <button className="w-full py-4 px-8 rounded-full bg-white hover:bg-gray-100 text-gray-900 font-semibold text-sm shadow-xl flex items-center justify-center gap-2 transition duration-200">
                        <span>Enter Studio Dashboard</span>
                        <ArrowRight className="w-4 h-4 text-gray-900" />
                      </button>
                    </Link>
                  ) : (
                    <div className="w-full">
                      <GoogleButton onSuccess={() => navigate(PATHS.DASHBOARD)} />
                    </div>
                  )}
                </div>

                {/* Sub-CTA Trust Info */}
                <div className="flex items-center gap-4 text-xs font-mono text-muted pt-1">
                  <span className="flex items-center gap-1.5">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" /> No credit card required
                  </span>
                  <span>•</span>
                  <span>1 free full interview</span>
                  <span>•</span>
                  <span>15-min live session</span>
                </div>
              </div>
            </div>

            {/* RIGHT COLUMN: Realistic Live Product Studio Preview (~48%) */}
            <div className="lg:col-span-6 space-y-5">
              {/* Reference-Accurate "TRUSTED BY 10,000+ students" Glowing Card */}
              <div className="relative rounded-2xl bg-gradient-to-r from-[#2B1417]/90 via-[#210D10]/90 to-[#1A0A0C]/90 border border-[#E9C77C]/70 px-6 py-4 shadow-[0_0_35px_rgba(233,199,124,0.18)] flex items-center justify-between overflow-hidden">
                {/* Corner Sparkle Accents */}
                <span className="absolute top-2 right-3 text-gold text-sm animate-pulse">✦</span>
                <span className="absolute bottom-1.5 left-1/2 text-gold text-[10px]">✦</span>

                <div className="flex items-center gap-4">
                  <div className="w-11 h-11 rounded-full bg-gradient-to-br from-[#F5DDA5] to-[#D4AF5A] p-0.5 shadow-md flex items-center justify-center">
                    <div className="w-full h-full rounded-full bg-gradient-to-br from-[#F5DDA5] via-[#E9C77C] to-[#C99E42] flex items-center justify-center text-[#1A0A0C]">
                      <Check className="w-6 h-6 stroke-[3]" />
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] font-mono font-semibold uppercase tracking-[0.2em] text-[#E9C77C]">
                      TRUSTED BY
                    </div>
                    <div className="text-xl sm:text-2xl font-bold font-sans text-ivory tracking-tight">
                      10,000+ <span className="font-normal text-muted-light text-base">students</span>
                    </div>
                  </div>
                </div>

                <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-surface-elevated/70 border border-gold/30 text-xs font-mono text-gold-champagne">
                  <span>98.4% hire rate</span>
                </div>
              </div>

              {/* Main Studio Preview Card */}
              <div className="relative rounded-3xl bg-[#16090B] border border-surface-borderLight shadow-2xl shadow-crimson/15 overflow-hidden">
                {/* Decorative radial spotlight */}
                <div className="absolute top-0 right-0 w-80 h-80 bg-gradient-to-br from-gold/15 via-crimson/10 to-transparent blur-3xl pointer-events-none" />

                {/* Studio Top Status Bar */}
                <div className="px-5 py-3 border-b border-surface-border/80 bg-surface-card/60 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-rose-500 animate-pulse" />
                    <span className="text-xs font-mono text-rose-400 font-medium">Live</span>
                    <span className="text-xs font-mono text-muted-light">07:48</span>
                  </div>

                  <span className="text-xs font-mono text-muted-light tracking-wide">
                    Coding round
                  </span>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setActiveTab('cpp')}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono transition ${
                        activeTab === 'cpp'
                          ? 'bg-gold/15 text-gold-champagne border border-gold/40'
                          : 'text-muted hover:text-ivory'
                      }`}
                    >
                      C++
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('python')}
                      className={`px-2 py-0.5 rounded text-[11px] font-mono transition ${
                        activeTab === 'python'
                          ? 'bg-gold/15 text-gold-champagne border border-gold/40'
                          : 'text-muted hover:text-ivory'
                      }`}
                    >
                      Python
                    </button>
                  </div>
                </div>

                {/* Studio Content: 2 Sub-Columns (Avatars on left, Editor on right) */}
                <div className="p-4 sm:p-5 grid grid-cols-1 sm:grid-cols-12 gap-4">
                  {/* Sub-Column 1: Video Tiles (~5 cols) */}
                  <div className="sm:col-span-5 space-y-3 flex flex-col justify-between">
                    {/* Interviewer Tile */}
                    <div className="rounded-2xl bg-[#210F12] border border-surface-border p-3 space-y-2 relative overflow-hidden group">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-ivory">Riddhi</span>
                        <span className="text-[10px] font-mono text-gold-champagne bg-gold/10 px-1.5 py-0.5 rounded border border-gold/20">
                          AI interviewer
                        </span>
                      </div>

                      {/* Video Portrait Frame */}
                      <div className="h-28 rounded-xl bg-gradient-to-b from-[#2E1417] to-[#14080A] border border-crimson/30 flex flex-col items-center justify-center relative overflow-hidden">
                        <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-amber-600/40 to-rose-700/40 border border-gold/30 flex items-center justify-center text-3xl shadow-inner">
                          👩‍💼
                        </div>

                        {/* Animated Voice Soundwave Bars (10 Bars in Warm Gold) */}
                        <div className="absolute bottom-2.5 inset-x-0 flex items-center justify-center gap-1">
                          <div className="w-1 bg-[#E9C77C] rounded-full animate-soundwave-1" />
                          <div className="w-1 bg-[#E9C77C] rounded-full animate-soundwave-2" />
                          <div className="w-1 bg-[#E9C77C] rounded-full animate-soundwave-3" />
                          <div className="w-1 bg-[#E9C77C] rounded-full animate-soundwave-4" />
                          <div className="w-1 bg-[#F5DDA5] rounded-full animate-soundwave-1" />
                          <div className="w-1 bg-[#F5DDA5] rounded-full animate-soundwave-3" />
                          <div className="w-1 bg-[#E9C77C] rounded-full animate-soundwave-2" />
                          <div className="w-1 bg-[#E9C77C] rounded-full animate-soundwave-4" />
                          <div className="w-1 bg-[#E9C77C] rounded-full animate-soundwave-1" />
                          <div className="w-1 bg-[#E9C77C] rounded-full animate-soundwave-3" />
                        </div>
                      </div>
                    </div>

                    {/* Candidate Tile */}
                    <div className="rounded-2xl bg-[#210F12] border border-surface-border p-3 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-ivory">Arpita S. (you)</span>
                        <Mic className="w-3.5 h-3.5 text-muted-light" />
                      </div>

                      <div className="h-20 rounded-xl bg-[#14080A] border border-surface-border flex items-center justify-center relative">
                        <div className="w-11 h-11 rounded-full bg-blue-950/80 border border-blue-500/40 flex items-center justify-center text-blue-200 text-lg shadow-[0_0_15px_rgba(59,130,246,0.3)]">
                          🛡️
                        </div>
                        {/* Audio Volume status dots */}
                        <div className="absolute bottom-2 right-2 flex items-center gap-1">
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                          <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/40" />
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Sub-Column 2: Live Code Editor Preview (~7 cols) */}
                  <div className="sm:col-span-7 flex flex-col rounded-2xl bg-[#0F0708] border border-surface-border overflow-hidden">
                    {/* Editor Tab Bar */}
                    <div className="px-3 py-2 bg-surface-elevated/40 border-b border-surface-border flex items-center justify-between text-xs">
                      <div className="flex items-center gap-2">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
                        </div>
                        <span className="font-mono text-[11px] text-muted-light ml-2">
                          {activeTab === 'cpp' ? 'twoSum.cpp' : 'two_sum.py'}
                        </span>
                      </div>
                    </div>

                    {/* Syntax Highlighted Editor Body */}
                    <div className="p-3 font-mono text-[11px] sm:text-xs leading-5 text-gray-300 flex-1 overflow-x-auto select-none">
                      {activeTab === 'cpp' ? (
                        <div className="space-y-0.5">
                          <div><span className="text-muted/40 w-4 inline-block">1</span> <span className="text-purple-400">class</span> <span className="text-yellow-200">Solution</span> {'{'}</div>
                          <div><span className="text-muted/40 w-4 inline-block">2</span> <span className="text-purple-400">public:</span></div>
                          <div><span className="text-muted/40 w-4 inline-block">3</span>   vector&lt;<span className="text-blue-400">int</span>&gt; <span className="text-yellow-300">twoSum</span>(vector&lt;<span className="text-blue-400">int</span>&gt;&amp; nums, <span className="text-blue-400">int</span> target) {'{'}</div>
                          <div><span className="text-muted/40 w-4 inline-block">4</span>     unordered_map&lt;<span className="text-blue-400">int</span>, <span className="text-blue-400">int</span>&gt; seen;</div>
                          <div><span className="text-muted/40 w-4 inline-block">5</span>     <span className="text-purple-400">for</span> (<span className="text-blue-400">int</span> i = <span className="text-amber-300">0</span>; i &lt; nums.size(); i++) {'{'}</div>
                          <div><span className="text-muted/40 w-4 inline-block">6</span>       <span className="text-blue-400">int</span> need = target - nums[i];</div>
                          <div><span className="text-muted/40 w-4 inline-block">7</span>       <span className="text-purple-400">if</span> (seen.count(need)) <span className="text-purple-400">return</span> {'{'}seen[need], i{'}'};</div>
                          <div className="bg-[#2D1418] -mx-3 px-3 py-0.5 rounded flex items-center">
                            <span className="text-muted/40 w-4 inline-block">8</span>
                            <span>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;seen[nums[i]] = </span>
                            <span className="inline-block w-1.5 h-3.5 bg-[#E9C77C] align-middle ml-0.5 animate-blink" />
                          </div>
                        </div>
                      ) : (
                        <div className="space-y-0.5">
                          <div><span className="text-muted/40 w-4 inline-block">1</span> <span className="text-purple-400">class</span> <span className="text-yellow-200">Solution</span>:</div>
                          <div><span className="text-muted/40 w-4 inline-block">2</span>   <span className="text-purple-400">def</span> <span className="text-yellow-300">twoSum</span>(self, nums: list[int], target: int) -&gt; list[int]:</div>
                          <div><span className="text-muted/40 w-4 inline-block">3</span>     seen = {'{}'}</div>
                          <div><span className="text-muted/40 w-4 inline-block">4</span>     <span className="text-purple-400">for</span> i, val <span className="text-purple-400">in</span> enumerate(nums):</div>
                          <div><span className="text-muted/40 w-4 inline-block">5</span>       need = target - val</div>
                          <div><span className="text-muted/40 w-4 inline-block">6</span>       <span className="text-purple-400">if</span> need <span className="text-purple-400">in</span> seen:</div>
                          <div><span className="text-muted/40 w-4 inline-block">7</span>         <span className="text-purple-400">return</span> [seen[need], i]</div>
                          <div className="bg-[#2D1418] -mx-3 px-3 py-0.5 rounded flex items-center">
                            <span className="text-muted/40 w-4 inline-block">8</span>
                            <span>&nbsp;&nbsp;&nbsp;&nbsp;seen[val] = </span>
                            <span className="inline-block w-1.5 h-3.5 bg-[#E9C77C] align-middle ml-0.5 animate-blink" />
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Studio Bottom Banner */}
                <div className="py-3 px-4 bg-surface-card/40 border-t border-surface-border text-center">
                  <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#1F0E11] border border-[#E9C77C]/40 text-xs font-sans text-[#F5DDA5] shadow-sm">
                    <Eye className="w-3.5 h-3.5 text-gold" />
                    <span>Your interviewer sees your code as you type</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* HOW IT WORKS SECTION — 3-STAGE REVERSE-ENGINEERED LOOP   */}
        {/* ======================================================== */}
        <section id="how-it-works" className="max-w-7xl mx-auto px-6 sm:px-10 scroll-mt-28 space-y-12">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-crimson/15 border border-crimson/30 text-crimson-light text-xs font-mono uppercase tracking-wider">
              Simulation Loop
            </div>
            <h2 className="text-3xl sm:text-4xl font-serif font-bold text-ivory tracking-tight">
              How InterviewX Works
            </h2>
            <p className="text-sm sm:text-base text-muted-light font-sans">
              Engineered to mirror Tier-1 technical rounds: voice problem statement, collaborative coding on a live IDE, and strict rubric calibration.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {/* Step 1 */}
            <div className="rounded-3xl bg-surface-card border border-surface-borderLight p-7 space-y-5 hover:border-gold/40 transition duration-300 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-surface-elevated border border-surface-border flex items-center justify-center text-gold font-mono font-bold text-lg">
                  01
                </div>
                <h3 className="font-serif font-bold text-xl text-ivory">
                  Spoken Problem Briefing
                </h3>
                <p className="text-xs sm:text-sm text-muted-light leading-relaxed">
                  The AI interviewer introduces the problem out loud, establishes algorithmic constraints, clarifies edge cases, and cross-examines your initial approach.
                </p>
              </div>
              <div className="pt-4 border-t border-surface-border flex items-center gap-2 text-xs font-mono text-gold-champagne">
                <Mic className="w-3.5 h-3.5" /> Sub-second voice pipeline
              </div>
            </div>

            {/* Step 2 */}
            <div className="rounded-3xl bg-surface-card border border-surface-borderLight p-7 space-y-5 hover:border-gold/40 transition duration-300 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-surface-elevated border border-surface-border flex items-center justify-center text-crimson-light font-mono font-bold text-lg">
                  02
                </div>
                <h3 className="font-serif font-bold text-xl text-ivory">
                  Live Coding & Sandboxed Execution
                </h3>
                <p className="text-xs sm:text-sm text-muted-light leading-relaxed">
                  Write solution logic in Monaco editor. Your interviewer monitors each keystroke, notes your time/space complexity, and intervenes if you miss crucial edge cases.
                </p>
              </div>
              <div className="pt-4 border-t border-surface-border flex items-center gap-2 text-xs font-mono text-emerald-400">
                <Terminal className="w-3.5 h-3.5" /> C++, Python, Java & TS Runner
              </div>
            </div>

            {/* Step 3 */}
            <div className="rounded-3xl bg-surface-card border border-surface-borderLight p-7 space-y-5 hover:border-gold/40 transition duration-300 flex flex-col justify-between">
              <div className="space-y-4">
                <div className="w-12 h-12 rounded-2xl bg-surface-elevated border border-surface-border flex items-center justify-center text-purple-400 font-mono font-bold text-lg">
                  03
                </div>
                <h3 className="font-serif font-bold text-xl text-ivory">
                  Honest Rubric Scorecard
                </h3>
                <p className="text-xs sm:text-sm text-muted-light leading-relaxed">
                  Receive an exhaustive report assessing DSA optimality, code cleanliness, communication clarity, and exact behavioral flags to address before your real bar.
                </p>
              </div>
              <div className="pt-4 border-t border-surface-border flex items-center gap-2 text-xs font-mono text-purple-300">
                <BarChart3 className="w-3.5 h-3.5" /> Unbiased hiring committee bar
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* WHY IT FEELS REAL SECTION                                */}
        {/* ======================================================== */}
        <section id="why-it-feels-real" className="max-w-7xl mx-auto px-6 sm:px-10 scroll-mt-28 space-y-12">
          <div className="text-center max-w-3xl mx-auto space-y-3">
            <h2 className="text-3xl sm:text-4xl font-serif font-bold text-ivory tracking-tight">
              Why It Feels Uncannily Real
            </h2>
            <p className="text-sm sm:text-base text-muted-light">
              Built by engineers who have conducted hundreds of real FAANG and Tier-1 interviews.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            <div className="rounded-2xl bg-surface-card/60 border border-surface-border p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-gold/15 text-gold-champagne flex items-center justify-center">
                <Zap className="w-5 h-5" />
              </div>
              <h4 className="font-serif font-bold text-base text-ivory">Conversational Audio</h4>
              <p className="text-xs text-muted-light leading-relaxed">
                Powered by ultra-low-latency WebRTC streams. Speak naturally, think out loud, and receive real-time verbal confirmation.
              </p>
            </div>

            <div className="rounded-2xl bg-surface-card/60 border border-surface-border p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-crimson/15 text-crimson-light flex items-center justify-center">
                <Cpu className="w-5 h-5" />
              </div>
              <h4 className="font-serif font-bold text-base text-ivory">Realistic Interruptions</h4>
              <p className="text-xs text-muted-light leading-relaxed">
                Say &quot;Wait, let me rethink this&quot; and the AI interviewer yields gracefully, preserving the exact flow of human technical dialogues.
              </p>
            </div>

            <div className="rounded-2xl bg-surface-card/60 border border-surface-border p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
                <Code2 className="w-5 h-5" />
              </div>
              <h4 className="font-serif font-bold text-base text-ivory">Live Code Compiler</h4>
              <p className="text-xs text-muted-light leading-relaxed">
                Execute code against real hidden unit tests with strict CPU and memory limits. No mocked outputs or fake console logs.
              </p>
            </div>

            <div className="rounded-2xl bg-surface-card/60 border border-surface-border p-6 space-y-3">
              <div className="w-10 h-10 rounded-xl bg-purple-500/15 text-purple-400 flex items-center justify-center">
                <ShieldCheck className="w-5 h-5" />
              </div>
              <h4 className="font-serif font-bold text-base text-ivory">Zero Flattery Rubric</h4>
              <p className="text-xs text-muted-light leading-relaxed">
                Get frank, unvarnished feedback. If your time complexity is suboptimal or your explanation was vague, InterviewX tells you directly.
              </p>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* EVALUATOR PERSONAS SECTION                               */}
        {/* ======================================================== */}
        <section id="interviewers" className="max-w-7xl mx-auto px-6 sm:px-10 scroll-mt-28 space-y-12">
          <div className="text-center max-w-2xl mx-auto space-y-3">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-gold/15 border border-gold/30 text-gold-champagne text-xs font-mono uppercase tracking-wider">
              Specialized Evaluators
            </div>
            <h2 className="text-3xl sm:text-4xl font-serif font-bold text-ivory tracking-tight">
              Meet Your Specialized AI Interviewers
            </h2>
            <p className="text-xs sm:text-sm text-muted-light">
              Each persona tests distinct dimensions of technical competence, asking deep follow-ups based on your resume and live code.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {INTERVIEWERS.map((agent) => (
              <div
                key={agent.id}
                className="bg-surface-card border border-surface-borderLight rounded-3xl p-6 space-y-5 hover:border-gold/50 hover:shadow-card-dark transition-all duration-300 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <span className="text-3xl p-2 bg-surface-elevated rounded-2xl border border-surface-border">
                      {agent.avatar}
                    </span>
                    <span className="text-[10px] px-2.5 py-1 bg-surface-elevated text-gold-champagne font-mono rounded-lg border border-surface-border">
                      {agent.company}
                    </span>
                  </div>

                  <div>
                    <h3 className="font-serif font-bold text-lg text-ivory">{agent.name}</h3>
                    <p className="text-xs text-crimson-light font-medium">{agent.role}</p>
                  </div>

                  <p className="text-xs text-muted-light leading-relaxed">
                    {agent.tagline}
                  </p>

                  <div className="space-y-1.5 pt-2">
                    <div className="text-[10px] font-mono text-muted uppercase">Focus Areas</div>
                    <div className="flex flex-wrap gap-1.5">
                      {agent.topics.map((t) => (
                        <span
                          key={t}
                          className="text-[10px] px-2 py-0.5 rounded-md bg-surface-elevated text-muted-light border border-surface-border"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="pt-4 border-t border-surface-border">
                  <Link to={isAuthenticated ? PATHS.DASHBOARD : PATHS.LOGIN}>
                    <button className="w-full py-2.5 rounded-xl text-xs font-semibold bg-surface-elevated hover:bg-surface-highlight border border-surface-border text-ivory transition flex items-center justify-center gap-1.5">
                      <span>Interview with {agent.name.split(' ')[0]}</span>
                      <ChevronRight className="w-3.5 h-3.5 text-gold-champagne" />
                    </button>
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* ======================================================== */}
        {/* LIVE CODING & FEEDBACK PREVIEW                           */}
        {/* ======================================================== */}
        <section id="coding-experience" className="max-w-7xl mx-auto px-6 sm:px-10 scroll-mt-28">
          <div className="rounded-3xl bg-gradient-to-br from-[#1A0A0D] to-[#0F0809] border border-surface-borderLight p-8 sm:p-12 space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
              <div className="space-y-6">
                <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-950/60 border border-emerald-800/60 text-emerald-400 text-xs font-mono">
                  <Code2 className="w-3.5 h-3.5" /> Full Monaco IDE with Runner
                </div>
                <h3 className="text-2xl sm:text-3xl font-serif font-bold text-ivory">
                  Integrated Coding Environment Calibrated for Speed
                </h3>
                <p className="text-sm text-muted-light leading-relaxed">
                  InterviewX provides a zero-friction coding workspace with syntax highlighting, auto-completion, custom test case runners, and real-time execution feedback.
                </p>
                <ul className="space-y-3 text-xs text-muted-light font-sans">
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400" /> Multi-language support: C++, Python 3, Java, TypeScript
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400" /> Custom test case input & output comparison
                  </li>
                  <li className="flex items-center gap-2">
                    <Check className="w-4 h-4 text-emerald-400" /> Interleaved interviewer chat & voice transcript
                  </li>
                </ul>
              </div>

              {/* Rubric Scorecard Card Preview */}
              <div id="feedback" className="rounded-2xl bg-surface-card border border-surface-borderLight p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-surface-border pb-4">
                  <div>
                    <span className="text-xs font-mono text-muted">MOCK EVALUATION RESULT</span>
                    <h4 className="text-lg font-serif font-bold text-ivory">Senior DSA Round</h4>
                  </div>
                  <div className="text-right">
                    <span className="text-2xl font-bold font-mono text-gold-champagne">88/100</span>
                    <span className="block text-[10px] font-mono text-emerald-400 font-semibold">STRONG HIRE</span>
                  </div>
                </div>

                <div className="space-y-3 text-xs font-mono">
                  <div>
                    <div className="flex justify-between text-muted-light mb-1">
                      <span>Algorithmic Optimality (O(N) Time, O(N) Space)</span>
                      <span className="text-gold font-bold">92%</span>
                    </div>
                    <div className="w-full h-2 bg-surface-elevated rounded-full overflow-hidden">
                      <div className="h-full bg-gold rounded-full" style={{ width: '92%' }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-muted-light mb-1">
                      <span>Edge Case Coverage & Bounds Check</span>
                      <span className="text-crimson-light font-bold">85%</span>
                    </div>
                    <div className="w-full h-2 bg-surface-elevated rounded-full overflow-hidden">
                      <div className="h-full bg-crimson rounded-full" style={{ width: '85%' }} />
                    </div>
                  </div>

                  <div>
                    <div className="flex justify-between text-muted-light mb-1">
                      <span>Verbal Communication & Think-Aloud Clarity</span>
                      <span className="text-emerald-400 font-bold">87%</span>
                    </div>
                    <div className="w-full h-2 bg-surface-elevated rounded-full overflow-hidden">
                      <div className="h-full bg-emerald-400 rounded-full" style={{ width: '87%' }} />
                    </div>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-surface-elevated border border-surface-border text-xs text-muted-light font-sans italic">
                  &quot;Candidate correctly identified the hash map tradeoff over O(N²) brute force. Recommended follow-up: practice discussing memory locality for large data streams.&quot;
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ======================================================== */}
        {/* FINAL CALL TO ACTION                                     */}
        {/* ======================================================== */}
        <section className="max-w-4xl mx-auto px-6 text-center space-y-6 relative">
          <div className="w-72 h-72 bg-crimson/20 rounded-full blur-3xl pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2" />

          <h2 className="text-3xl sm:text-5xl font-serif font-bold text-ivory tracking-tight leading-tight relative z-10">
            Face your interview <br />
            <span className="font-serif italic text-transparent bg-clip-text bg-gradient-to-r from-gold-champagne via-gold to-gold-champagne">
              before it&apos;s real.
            </span>
          </h2>

          <p className="text-sm sm:text-base text-muted-light max-w-xl mx-auto relative z-10 font-sans">
            Start a free spoken technical mock interview today. No credit card required.
          </p>

          <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-4 relative z-10 max-w-md mx-auto">
            {isAuthenticated ? (
              <Link to={PATHS.DASHBOARD} className="w-full">
                <button className="w-full py-4 px-8 rounded-full bg-white hover:bg-gray-100 text-gray-900 font-semibold text-sm shadow-xl flex items-center justify-center gap-2 transition duration-200">
                  <span>Enter Studio Dashboard</span>
                  <ArrowRight className="w-4 h-4 text-gray-900" />
                </button>
              </Link>
            ) : (
              <div className="w-full">
                <GoogleButton onSuccess={() => navigate(PATHS.DASHBOARD)} />
              </div>
            )}
          </div>
        </section>
      </main>

      {/* Modern High-End Footer */}
      <Footer />
    </div>
  );
};
