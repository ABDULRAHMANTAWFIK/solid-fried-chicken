import React, { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Flame, ArrowLeft, Sparkles, ShieldCheck, Clock, Award, Phone } from 'lucide-react';
import { playCrunchSound } from '../utils/audio';
import { asset } from '../utils/asset';

gsap.registerPlugin(ScrollTrigger);

interface HeroProps {
  onOpenOrder: () => void;
  onNavigateMenu?: () => void;
}

export const Hero: React.FC<HeroProps> = ({ onOpenOrder, onNavigateMenu }) => {
  const heroRef = useRef<HTMLDivElement>(null);
  const headlineRef = useRef<HTMLHeadingElement>(null);
  const chickenImageRef = useRef<HTMLDivElement>(null);
  const ctaContainerRef = useRef<HTMLDivElement>(null);
  const backgroundGlowRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        // ── 1. ENTRANCE TIMELINE ──────────────────────────────────────────
        const tl = gsap.timeline({ defaults: { ease: 'power4.out' } });

        tl.fromTo(
          backgroundGlowRef.current,
          { opacity: 0, scale: 0.6 },
          { opacity: 1, scale: 1, duration: 1.4 }
        )
          .fromTo(
            '.hero-badge-tag',
            { opacity: 0, y: -20, scale: 0.9 },
            { opacity: 1, y: 0, scale: 1, duration: 0.7, ease: 'back.out(1.8)' },
            '-=1.0'
          )
          .fromTo(
            '.hero-text-line',
            { opacity: 0, y: 40 },
            { opacity: 1, y: 0, stagger: 0.12, duration: 0.9 },
            '-=0.7'
          )
          .fromTo(
            '.hero-sub-p',
            { opacity: 0, y: 25 },
            { opacity: 1, y: 0, duration: 0.7 },
            '-=0.5'
          )
          .fromTo(
            chickenImageRef.current,
            { opacity: 0, scale: 0.8, y: 40, rotation: 4 },
            { opacity: 1, scale: 1, y: 0, rotation: 0, duration: 1.1, ease: 'back.out(1.4)' },
            '-=0.9'
          )
          .fromTo(
            '.hero-floating-pill',
            { opacity: 0, scale: 0.5, y: 25 },
            { opacity: 1, scale: 1, y: 0, stagger: 0.12, duration: 0.7, ease: 'back.out(2)' },
            '-=0.6'
          )
          .fromTo(
            ctaContainerRef.current,
            { opacity: 0, y: 20 },
            { opacity: 1, y: 0, duration: 0.7 },
            '-=0.5'
          )
          .fromTo(
            '.hero-proof-item',
            { opacity: 0, y: 15 },
            { opacity: 1, y: 0, stagger: 0.08, duration: 0.6 },
            '-=0.4'
          );

        // Chicken pieces drop into the bucket, one after another
        tl.fromTo(
          '.bucket-piece',
          { opacity: 0, y: -120, scale: 0.82 },
          { opacity: 1, y: 0, scale: 1, stagger: 0.16, duration: 0.9, ease: 'bounce.out' },
          0.6
        );

        // ── 2. CONTINUOUS FLOATING MOTION (transform-only, mobile-smooth) ──
        gsap.to('.hero-chicken-inner', {
          y: -8,
          rotation: -0.6,
          duration: 3.2,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
        });
        gsap.to('.bucket-piece', {
          y: -7,
          duration: 2.1,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
          stagger: { each: 0.35, from: 'start' },
          delay: 2.0,
        });

        // ── 3. SMOOTH SCROLL PARALLAX ─────────────────────────────────────
        gsap.to(chickenImageRef.current, {
          y: 90,
          scale: 1.05,
          ease: 'none',
          scrollTrigger: {
            trigger: heroRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: 1.2,
          },
        });

        gsap.to(headlineRef.current, {
          y: -40,
          opacity: 0.7,
          ease: 'none',
          scrollTrigger: {
            trigger: heroRef.current,
            start: 'top top',
            end: 'bottom top',
            scrub: 0.8,
          },
        });
      }, heroRef);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      id="hero"
      ref={heroRef}
      className="relative min-h-screen flex items-center justify-center pt-32 pb-20 overflow-hidden bg-[#070709]"
    >
      {/* Background Volumetric Glows */}
      <div
        ref={backgroundGlowRef}
        className="absolute inset-0 pointer-events-none overflow-hidden z-0"
      >
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] sm:w-[950px] h-[550px] bg-gradient-to-tr from-[#E60012]/30 via-[#FF6B00]/15 to-transparent blur-[150px] rounded-full" />
        <div className="absolute -bottom-24 left-10 w-[500px] h-[400px] bg-[#E60012]/15 blur-[140px] rounded-full" />
        <div className="absolute inset-0 bg-grain opacity-30 mix-blend-overlay" />
      </div>

      {/* Subtle Geometric Background Grid */}
      <div className="absolute inset-0 opacity-[0.07] pointer-events-none bg-[linear-gradient(to_right,#e60012_1px,transparent_1px),linear-gradient(to_bottom,#e60012_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_40%,#000_70%,transparent_100%)] z-0" />

      {/* Mascot Watermark Background Silhouette */}
      <div className="absolute -left-10 top-1/2 -translate-y-1/2 w-[500px] lg:w-[650px] opacity-[0.035] pointer-events-none select-none z-0">
        <img src={asset('solid_mascot.webp')} alt="" className="w-full h-auto filter invert" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-8 items-center">
          
          {/* Right Column (in RTL): Typography & CTAs */}
          <div className="lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-right">
            
            {/* Top Tagline Badge */}
            <div className="hero-badge-tag inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-950/70 border border-[#E60012]/60 text-white text-xs sm:text-sm font-headline mb-6 backdrop-blur-md shadow-[0_0_20px_rgba(230,0,18,0.3)]">
              <Flame className="w-4 h-4 text-[#E60012] fill-[#E60012] animate-pulse" />
              <span>أقرمش فرايد تشيكن فريش في مصر 🔥</span>
              <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
            </div>

            {/* Main Headline */}
            <h1
              ref={headlineRef}
              className="font-headline leading-[1.05] text-white mb-6"
              style={{ fontSize: 'clamp(2.8rem, 6.5vw, 6.5rem)' }}
            >
              <span className="block hero-text-line">
                عاشق القرمشة؟
              </span>
              <span className="block hero-text-line text-[#E60012]">
                مكانك هنا في سوليد!
              </span>
              <span className="block hero-text-line text-zinc-300 text-2xl sm:text-4xl md:text-5xl mt-2 font-headline font-bold">
                طعم فريش ملوش منافس
              </span>
            </h1>

            {/* Natural Sub-copy */}
            <p className="hero-sub-p max-w-xl text-base sm:text-lg md:text-xl text-zinc-300 font-medium leading-relaxed mb-8">
              فراخ مزارع طازة يوم بيومه بتتنقع ٤٨ ساعة في تتبيلتنا الخاصة، وبتنزل الزيت سخنة أول ما تطلب. مفيش فراخ بايتة ولا زيت تقيل.. قرمشة حقيقية وطعم يروق عليك في كل سهرة.
            </p>

            {/* Primary & Secondary CTAs */}
            <div
              ref={ctaContainerRef}
              className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto mb-10"
            >
              <button
                onClick={() => {
                  playCrunchSound();
                  onOpenOrder();
                }}
                className="w-full sm:w-auto px-9 py-4 rounded-2xl bg-gradient-to-r from-[#E60012] via-[#f50013] to-[#cc0010] text-white font-headline text-xl sm:text-2xl shadow-[0_10px_35px_-5px_rgba(230,0,18,0.7)] hover:shadow-[0_15px_45px_rgba(230,0,18,0.9)] hover:scale-105 active:scale-95 transition-all duration-300 flex items-center justify-center gap-3 group cursor-pointer border border-red-500/50"
              >
                <span>اطلب دليفري دلوقتي</span>
                <ArrowLeft className="w-6 h-6 group-hover:-translate-x-1.5 transition-transform" />
              </button>

              <button
                onClick={() => {
                  playCrunchSound();
                  if (onNavigateMenu) {
                    onNavigateMenu();
                  } else {
                    const el = document.getElementById('menu');
                    el?.scrollIntoView({ behavior: 'smooth' });
                  }
                }}
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-zinc-900/90 hover:bg-zinc-800 text-white font-headline text-lg border border-zinc-700 hover:border-[#E60012] transition-all duration-300 flex items-center justify-center gap-2 group backdrop-blur-md cursor-pointer"
              >
                <span>تصفح المنيو الكامل والأسعار</span>
                <span className="w-2.5 h-2.5 rounded-full bg-[#E60012] group-hover:scale-150 transition-transform" />
              </button>

              <a
                href="tel:01010926702"
                onClick={playCrunchSound}
                dir="ltr"
                className="hidden xl:flex items-center gap-2 px-5 py-4 rounded-2xl bg-black/60 border border-zinc-800 hover:border-red-600/60 text-zinc-300 hover:text-white transition-all text-sm font-headline"
              >
                <Phone className="w-4 h-4 text-[#E60012]" />
                <span>01010926702</span>
              </a>
            </div>

            {/* Quick Proof Badges */}
            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-5 pt-4 border-t border-zinc-800/80 text-zinc-300 text-xs sm:text-sm font-headline">
              <div className="hero-proof-item flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#E60012]" />
                <span>فراخ فريش ١٠٠٪</span>
              </div>
              <div className="hero-proof-item flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#FF6B00]" />
                <span>توصيل شغال لحد ٤ الفجر</span>
              </div>
              <div className="hero-proof-item flex items-center gap-2">
                <Award className="w-4 h-4 text-yellow-400" />
                <span>قرمشة وسخونة مضمونة</span>
              </div>
            </div>
          </div>

          {/* Left Column (in RTL): Hero Cinematic Product Centerpiece */}
          <div className="lg:col-span-5 relative flex items-center justify-center">
            
            {/* Ambient Circular Red Halo */}
            <div className="absolute w-[360px] sm:w-[480px] h-[360px] sm:h-[480px] rounded-full border border-red-600/25 bg-gradient-to-b from-[#E60012]/20 to-transparent blur-2xl pointer-events-none animate-pulse" />
            <div className="absolute w-[320px] sm:w-[420px] h-[320px] sm:h-[420px] rounded-full border border-dashed border-[#E60012]/40 pointer-events-none animate-[spin_50s_linear_infinite]" />

            {/* Centerpiece: Solid bucket with chicken pieces dropping in */}
            <div ref={chickenImageRef} className="relative z-10 w-[min(88vw,400px)] sm:max-w-[500px] sm:w-full">
              <div className="hero-chicken-inner relative aspect-[4/4.35] will-change-transform">
                {/* Back rim of the bucket */}
                <img
                  src={asset('images/solid_bucket_back.webp')}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  className="absolute inset-x-[4%] bottom-0 w-[92%] z-0 select-none pointer-events-none"
                />

                {/* Chicken pieces (tucked behind the bucket front) */}
                <div className="absolute left-1/2 -translate-x-1/2 top-[1%] w-[60%] z-10 pointer-events-none">
                  <img
                    src={asset('images/chicken_bites_transparent.webp')}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="bucket-piece w-full select-none will-change-transform drop-shadow-[0_18px_24px_rgba(0,0,0,0.55)]"
                  />
                </div>
                <div className="absolute left-[-3%] top-[11%] w-[57%] -rotate-[22deg] z-10 pointer-events-none">
                  <img
                    src={asset('images/chicken_drumstick_single.webp')}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className="bucket-piece w-full select-none will-change-transform drop-shadow-[0_18px_24px_rgba(0,0,0,0.55)]"
                  />
                </div>
                <div className="absolute right-[-3%] top-[9%] w-[57%] rotate-[22deg] -scale-x-100 z-10 pointer-events-none">
                  <img
                    src={asset('images/chicken_drumstick_single.webp')}
                    alt="علبة سوليد مليانة قطع فراخ مقرمشة"
                    draggable={false}
                    className="bucket-piece w-full select-none will-change-transform drop-shadow-[0_18px_24px_rgba(0,0,0,0.55)]"
                  />
                </div>

                {/* Bucket front covers the lower half of the pieces */}
                <img
                  src={asset('images/solid_bucket_front.webp')}
                  alt=""
                  aria-hidden="true"
                  draggable={false}
                  fetchPriority="high"
                  className="absolute inset-x-[4%] bottom-0 w-[92%] z-20 select-none pointer-events-none drop-shadow-[0_30px_50px_rgba(230,0,18,0.35)]"
                />

                <div className="absolute top-2 left-2 sm:top-4 sm:left-4 z-30 bg-black/85 backdrop-blur-md border border-red-500/50 rounded-xl px-3.5 py-1.5 flex items-center gap-2 shadow-lg">
                  <span className="w-2.5 h-2.5 rounded-full bg-[#E60012] animate-ping" />
                  <span className="text-xs font-headline text-white">
                    تجهيز وقلي فريش فوراً 🔥
                  </span>
                </div>
              </div>

            {/* Floating Badge 1 - Bottom Right */}
              <div className="hero-floating-pill absolute -bottom-5 -right-4 sm:-right-6 bg-zinc-900/95 border-2 border-[#E60012] p-4 rounded-2xl shadow-[0_15px_40px_rgba(0,0,0,0.8)] backdrop-blur-xl flex items-center gap-3.5 z-20">
                <div className="w-12 h-12 rounded-xl bg-[#E60012] flex items-center justify-center font-headline text-2xl text-white shadow-md shrink-0">
                  ٤٨<span className="text-xs">س</span>
                </div>
                <div>
                  <div className="font-headline text-sm text-white">
                    تتبيلة منقوعة ٤٨ ساعة
                  </div>
                  <div className="text-zinc-400 text-xs mt-0.5">طعم شارب واصل لحد العظم</div>
                </div>
              </div>

              {/* Floating Badge 2 - Top Right */}
              <div className="hero-floating-pill absolute -top-5 -right-3 sm:-right-4 bg-black/90 border border-yellow-500/40 px-4 py-2.5 rounded-xl shadow-xl backdrop-blur-md flex items-center gap-2.5 z-20">
                <span className="text-xl">🍗</span>
                <div>
                  <span className="font-headline text-yellow-400 text-lg">١٠٠٪</span>
                  <span className="text-xs font-headline text-zinc-200 mr-1.5">
                    فراخ مزارع طازة
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Scroll Prompt */}
      <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex flex-col items-center gap-1.5 text-zinc-500 text-xs font-headline z-10 pointer-events-none">
        <span>انزل شوف الأصناف والعروض</span>
        <div className="w-4 h-7 rounded-full border-2 border-zinc-700 flex justify-center p-1">
          <div className="w-1 h-2 bg-[#E60012] rounded-full animate-bounce" />
        </div>
      </div>
    </section>
  );
};
