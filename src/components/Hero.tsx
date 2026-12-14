import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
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

/**
 * Chicken pieces exactly as choreographed in the original deployment build:
 * each piece rains from high above (startX/startY/startRot) and lands at its
 * place in the pile (landX/landY/landRot/landScale), back row first, so the
 * bucket fills up into a crispy mountain.
 */
/**
 * Balanced choreography (user feedback 14 Dec 2026): every piece starts
 * directly above its own landing spot, inside the bucket mouth's width
 * (mouth spans roughly x 46..434 on the 480px stage, centre 240), drops a
 * short, readable distance and settles gently — nothing appears beside or
 * outside the box, and the fall is calm instead of a fast rain.
 */
const BUCKET_PIECES = [
  { id: 1, src: 'images/chicken_bites_transparent.webp', name: 'قطع مقرمشة قاع الفوهة يسار', landX: -42, landY: -88, landRot: -5, landScale: 1, width: 205, height: 205, startRot: -14, zIndex: 11 },
  { id: 2, src: 'images/chicken_drumstick_single.webp', name: 'دبوس ذهبي قاع الفوهة يمين', landX: 48, landY: -92, landRot: 14, landScale: 0.92, width: 240, height: 160, startRot: 24, zIndex: 12, flipX: true },
  { id: 3, src: 'images/chicken_bites_transparent.webp', name: 'قطع مقرمشة منتصف الفوهة', landX: -4, landY: -102, landRot: 2, landScale: 1.05, width: 235, height: 235, startRot: 8, zIndex: 13 },
  { id: 4, src: 'images/chicken_bites_transparent.webp', name: 'طبقة وسطى يسار', landX: -44, landY: -132, landRot: -5, landScale: 1.02, width: 230, height: 230, startRot: -12, zIndex: 14 },
  { id: 5, src: 'images/chicken_drumstick_single.webp', name: 'دبوس الطبقة الوسطى يمين', landX: 40, landY: -140, landRot: 10, landScale: 0.95, width: 260, height: 175, startRot: 18, zIndex: 15, flipX: true },
  { id: 6, src: 'images/chicken_bites_transparent.webp', name: 'قلب الجبل بالمنتصف', landX: 0, landY: -160, landRot: 1, landScale: 1.08, width: 235, height: 235, startRot: -7, zIndex: 16 },
  { id: 7, src: 'images/chicken_bites_transparent.webp', name: 'كتلة تسند القمة', landX: -20, landY: -186, landRot: 5, landScale: 1.02, width: 220, height: 220, startRot: 12, zIndex: 17 },
  { id: 8, src: 'images/chicken_drumstick_single.webp', name: 'دبوس القمة الذهبي', landX: -2, landY: -212, landRot: 14, landScale: 1, width: 245, height: 165, startRot: 22, zIndex: 18 },
] as const;

/** How far above its landing spot each piece starts its drop (px). */
const DROP_HEIGHT = 215;

export const Hero: React.FC<HeroProps> = ({ onOpenOrder, onNavigateMenu }) => {
  const [animationDone, setAnimationDone] = useState(false);
  const heroRef = useRef<HTMLElement>(null);
  const stageWrapRef = useRef<HTMLDivElement>(null);
  const bucketRef = useRef<HTMLDivElement>(null);
  const pieceRefs = useRef<(HTMLDivElement | null)[]>([]);
  const particleRef = useRef<HTMLDivElement>(null);
  const textColRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);
  const timelineRef = useRef<gsap.core.Timeline | null>(null);

  // Preload the bucket layers so the rain starts instantly
  useEffect(() => {
    [
      'images/solid_bucket_full_v8.webp',
      'images/solid_bucket_full_v8.webp',
      'images/chicken_drumstick_single.webp',
      'images/chicken_bites_transparent.webp',
      'solid_mascot.webp',
    ].forEach((src) => {
      const img = new Image();
      img.src = asset(src);
    });
  }, []);

  useLayoutEffect(() => {
    const spawnCrumbs = (landX: number, landY: number) => {
      const layer = particleRef.current;
      if (!layer) return;
      for (let r = 0; r < 3; r++) {
        const crumb = document.createElement('div');
        const size = Math.random() * 4 + 3;
        crumb.style.position = 'absolute';
        crumb.style.width = `${size}px`;
        crumb.style.height = `${size}px`;
        crumb.style.left = `calc(50% + ${landX + (Math.random() * 40 - 20)}px)`;
        crumb.style.top = `calc(38% + ${landY + (Math.random() * 20 - 10)}px)`;
        crumb.style.borderRadius = `${Math.random() * 50}%`;
        crumb.style.backgroundImage = 'radial-gradient(circle, #FFE29A 15%, #E07A10 85%)';
        crumb.style.pointerEvents = 'none';
        crumb.style.zIndex = '35';
        layer.appendChild(crumb);
        const angle = (Math.random() * 140 + 200) * (Math.PI / 180);
        const distance = Math.random() * 34 + 18;
        gsap.to(crumb, {
          x: Math.cos(angle) * distance,
          y: Math.sin(angle) * distance,
          rotation: Math.random() * 360,
          opacity: 0,
          scale: 0.3,
          duration: Math.random() * 0.3 + 0.25,
          ease: 'power3.out',
          onComplete: () => crumb.remove(),
        });
      }
    };

    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: reduce)', () => {
      if (bucketRef.current) gsap.set(bucketRef.current, { x: 0, opacity: 1, scale: 1 });
      if (textColRef.current) gsap.set(textColRef.current, { opacity: 1, x: 0 });
      if (ctaRef.current) gsap.set(ctaRef.current, { opacity: 1, y: 0 });
      pieceRefs.current.forEach((el, t) => {
        if (!el) return;
        const piece = BUCKET_PIECES[t];
        gsap.set(el, { x: piece.landX, y: piece.landY, rotation: piece.landRot, scale: piece.landScale, opacity: 1 });
      });
      setAnimationDone(true);
    });

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        const isMobile = window.innerWidth < 1024;
        // On desktop the bucket starts centered on screen, then slides to its column
        let centerOffset = 0;
        if (bucketRef.current && !isMobile) {
          const rect = bucketRef.current.getBoundingClientRect();
          centerOffset = window.innerWidth / 2 - (rect.left + rect.width / 2);
        }
        gsap.set(bucketRef.current, { x: centerOffset, opacity: 0, scale: isMobile ? 0.92 : 0.98 });
        BUCKET_PIECES.forEach((piece, t) => {
          const el = pieceRefs.current[t];
          if (el) gsap.set(el, { x: piece.landX, y: piece.landY - (isMobile ? 150 : DROP_HEIGHT), rotation: piece.startRot, scale: piece.landScale * 0.94, opacity: 0 });
        });
        gsap.set(textColRef.current, { opacity: 0, x: isMobile ? 0 : 60 });
        gsap.set(ctaRef.current, { opacity: 0, y: 25 });

        const tl = gsap.timeline({
          paused: true,
          onComplete: () => {
            setAnimationDone(true);
            gsap.to(bucketRef.current, { y: -8, rotation: 0.6, duration: 3.2, ease: 'sine.inOut', repeat: -1, yoyo: true });
          },
        });
        timelineRef.current = tl;
        // 1) The box appears first, centered — then the rain begins
        tl.to(bucketRef.current, { opacity: 1, scale: isMobile ? 1 : 1.08, duration: 0.45, ease: 'power3.out' }, 0);
        tl.play();

        // The drop, balanced: one piece every 0.24s, a calm 0.6s gravity
        // fall straight into the mouth, a soft squash and gentle settle,
        // a barely-there bucket nudge and a few crumbs on every landing.
        BUCKET_PIECES.forEach((piece, r) => {
          const el = pieceRefs.current[r];
          if (!el) return;
          const at = 0.65 + r * 0.24;
          tl.to(el, { opacity: 1, duration: 0.18, ease: 'power1.out' }, at)
            .to(el, { y: piece.landY, rotation: piece.landRot, scale: piece.landScale, duration: 0.6, ease: 'power2.in' }, at)
            .to(el, { y: piece.landY + 4, scaleY: piece.landScale * 0.96, duration: 0.09, ease: 'power1.out' }, at + 0.6)
            .to(el, { y: piece.landY, scaleY: piece.landScale, duration: 0.35, ease: 'elastic.out(1, 0.55)' }, at + 0.69);
          tl.to(bucketRef.current, {
            keyframes: [
              { y: 1.5, duration: 0.07, ease: 'power1.out' },
              { y: 0, duration: 0.14, ease: 'power1.inOut' },
            ],
          }, at + 0.6);
          tl.add(() => spawnCrumbs(piece.landX, piece.landY), at + 0.6);
        });

        // A breath on the finished mountain, then the bucket parks aside
        // and only then do the words arrive.
        tl.to(bucketRef.current, { x: 0, scale: 1, duration: 1.05, ease: 'power3.inOut' }, 3.35);
        tl.to(textColRef.current, { opacity: 1, x: 0, duration: 0.85, ease: 'power3.out' }, 3.8)
          .to(ctaRef.current, { opacity: 1, y: 0, duration: 0.7, ease: 'power3.out' }, 4.05);

        gsap.to(stageWrapRef.current, {
          y: 55,
          scale: 0.97,
          ease: 'none',
          scrollTrigger: { trigger: heroRef.current, start: 'top top', end: 'bottom top', scrub: 0.8 },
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
      className="relative min-h-screen flex items-center justify-center pt-28 pb-16 overflow-hidden bg-[#070709] select-none"
    >
      {/* Background glows (radial gradients, no expensive blur filters) */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0">
        <div className="absolute top-1/3 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] sm:w-[950px] h-[550px] bg-[radial-gradient(ellipse_at_center,rgba(230,0,18,0.2)_0%,rgba(255,107,0,0.08)_40%,transparent_70%)] rounded-full" />
        <div className="absolute -bottom-24 left-10 w-[500px] h-[400px] bg-[radial-gradient(ellipse_at_center,rgba(230,0,18,0.14)_0%,transparent_70%)] rounded-full" />
        <div className="absolute inset-0 bg-grain opacity-20 pointer-events-none" />
      </div>

      {/* Geometric grid */}
      <div className="absolute inset-0 opacity-[0.06] pointer-events-none bg-[linear-gradient(to_right,#e60012_1px,transparent_1px),linear-gradient(to_bottom,#e60012_1px,transparent_1px)] bg-[size:4rem_4rem] [mask-image:radial-gradient(ellipse_60%_50%_at_50%_40%,#000_70%,transparent_100%)] z-0" />

      {/* Mascot watermark */}
      <div className="absolute -left-10 top-1/2 -translate-y-1/2 w-[450px] lg:w-[600px] opacity-[0.03] pointer-events-none select-none z-0">
        <img src={asset('solid_mascot.webp')} alt="" className="w-full h-auto filter invert" />
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 w-full relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-8 items-center min-h-[75vh]">
          {/* Text column */}
          <div ref={textColRef} style={{ opacity: 0 }} className="order-2 lg:order-1 lg:col-span-7 flex flex-col items-center lg:items-start text-center lg:text-right">
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-950/70 border border-[#E60012]/60 text-white text-xs sm:text-sm font-headline mb-6 shadow-xl">
              <Flame className="w-4 h-4 text-[#E60012] fill-[#E60012] animate-pulse" />
              <span>أقرمش وألذ فرايد تشيكن فريش في مصر كلها 🔥</span>
              <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
            </div>

            <h1 className="font-headline leading-[1.08] text-white mb-6" style={{ fontSize: 'clamp(2.8rem, 6.2vw, 6.2rem)' }}>
              <span className="block text-white">عاشق القرمشة؟</span>
              <span className="block text-[#E60012] mt-1">مكانك هنا في سوليد!</span>
              <span className="block text-zinc-300 text-2xl sm:text-3xl md:text-4xl mt-3 font-headline font-bold">طعم فريش ملوش منافس</span>
            </h1>

            <p className="max-w-xl text-base sm:text-lg text-zinc-300 font-medium leading-relaxed mb-8">
              فراخ مزارع طازة يوم بيومه بتتنقع ٤٨ ساعة في تتبيلتنا الخاصة، وبتنزل الزيت سخنة أول ما تطلب.. باكت سوليد مليان قرمشة وسعادة تكفي اللمة وسهرات الصحاب.
            </p>

            <div ref={ctaRef} className="flex flex-col sm:flex-row items-center gap-4 w-full sm:w-auto mb-8">
              <button
                onClick={() => { playCrunchSound(); onOpenOrder(); }}
                className="w-full sm:w-auto px-9 py-4 rounded-2xl bg-gradient-to-r from-[#E60012] via-[#f50013] to-[#cc0010] text-white font-headline text-xl sm:text-2xl shadow-[0_10px_35px_-5px_rgba(230,0,18,0.7)] hover:shadow-[0_15px_45px_rgba(230,0,18,0.9)] hover:scale-105 active:scale-95 transition-all duration-300 flex items-center justify-center gap-3 group cursor-pointer border border-red-500/50"
              >
                <span>اطلب دليفري دلوقتي</span>
                <ArrowLeft className="w-6 h-6 group-hover:-translate-x-1.5 transition-transform" />
              </button>

              <button
                onClick={() => {
                  playCrunchSound();
                  if (onNavigateMenu) onNavigateMenu();
                  else document.getElementById('menu')?.scrollIntoView({ behavior: 'smooth' });
                }}
                className="w-full sm:w-auto px-8 py-4 rounded-2xl bg-zinc-900/90 hover:bg-zinc-800 text-white font-headline text-lg border border-zinc-700 hover:border-[#E60012] transition-all duration-300 flex items-center justify-center gap-2 group cursor-pointer"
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

            <div className="flex flex-wrap items-center justify-center lg:justify-start gap-5 pt-4 border-t border-zinc-800/80 text-zinc-300 text-xs sm:text-sm font-headline">
              <div className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#E60012]" />
                <span>فراخ فريش ١٠٠٪</span>
              </div>
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#FF6B00]" />
                <span>توصيل شغال لحد ٤ الفجر</span>
              </div>
              <div className="flex items-center gap-2">
                <Award className="w-4 h-4 text-yellow-400" />
                <span>قرمشة وسخونة مضمونة</span>
              </div>
            </div>
          </div>

          {/* Bucket stage */}
          <div className="order-1 lg:order-2 lg:col-span-5 relative flex items-center justify-center">
            <div ref={stageWrapRef} className="relative flex items-center justify-center w-full">
              <div
                ref={bucketRef}
                className="relative w-[min(92vw,340px)] h-[min(92vw,340px)] sm:w-[440px] sm:h-[440px] md:w-[480px] md:h-[480px] flex items-center justify-center"
                style={{ willChange: 'transform, opacity', opacity: 0 }}
              >
                {/* Ground shadows */}
                <div className="absolute -bottom-6 left-1/2 -translate-x-1/2 w-[300px] sm:w-[380px] h-[40px] bg-[radial-gradient(ellipse_at_center,rgba(0,0,0,0.8)_0%,transparent_70%)] rounded-[100%] pointer-events-none" />
                <div className="absolute -bottom-10 left-1/2 -translate-x-1/2 w-[340px] sm:w-[420px] h-[60px] bg-[radial-gradient(ellipse_at_center,rgba(230,0,18,0.2)_0%,transparent_70%)] rounded-[100%] pointer-events-none" />

                {/* Bucket interior (back rim) */}
                <img
                  src={asset('images/solid_bucket_back.webp')}
                  alt="Solid Bucket Interior"
                  draggable={false}
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
                  style={{ zIndex: 10 }}
                />

                {/* Falling chicken pieces */}
<div className="absolute inset-0 pointer-events-none" style={{ zIndex: 20, clipPath: 'polygon(6% 0%, 94% 0%, 94% 28%, 82% 100%, 18% 100%, 6% 28%)' }}>
                <div className="absolute inset-0 flex items-center justify-center scale-[0.74] sm:scale-[0.96]">
                  {BUCKET_PIECES.map((piece, t) => (
                    <div
                      key={piece.id}
                      ref={(el) => { pieceRefs.current[t] = el; }}
                      className="absolute"
                      style={{ width: piece.width, height: piece.height, zIndex: piece.zIndex, willChange: 'transform, opacity', opacity: 0 }}
                    >
                      <img
                        src={asset(piece.src)}
                        alt={piece.name}
                        draggable={false}
                        className={`w-full h-full object-contain select-none ${'flipX' in piece && piece.flipX ? '-scale-x-100' : ''}`}
                      />
                    </div>
                  ))}
                </div>
                </div>


                {/* Bucket front wall occludes the pile's lower half */}
                <img
                  src={asset('images/solid_bucket_front.webp')}
                  alt="Solid Fried Chicken Official Bucket"
                  draggable={false}
                  fetchPriority="high"
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none select-none"
                  style={{ zIndex: 25 }}
                />

                {/* Crumb particles layer */}
                <div ref={particleRef} className="absolute inset-0 pointer-events-none" style={{ zIndex: 35 }} />

                {animationDone && (
                  <>
                    <div className="absolute -bottom-4 right-2 sm:-right-4 bg-zinc-900/95 border-2 border-[#E60012] p-3.5 sm:p-4 rounded-2xl shadow-[0_15px_40px_rgba(0,0,0,0.9)] flex items-center gap-3 z-30">
                      <div className="w-11 h-11 rounded-xl bg-[#E60012] flex items-center justify-center font-headline text-xl text-white shadow-md shrink-0">
                        ٤٨<span className="text-[10px]">س</span>
                      </div>
                      <div>
                        <div className="font-headline text-xs sm:text-sm text-white">تتبيلة منقوعة ٤٨ ساعة</div>
                        <div className="text-zinc-400 text-[10px] sm:text-xs mt-0.5">طعم واصل لحد العظم</div>
                      </div>
                    </div>
                    <div className="absolute top-1 left-2 sm:-top-4 sm:-left-4 bg-black/90 border border-yellow-500/50 px-3.5 py-2 rounded-xl shadow-2xl flex items-center gap-2 z-30">
                      <span className="text-lg">🍗</span>
                      <div>
                        <span className="font-headline text-yellow-400 text-sm sm:text-base">١٠٠٪</span>
                        <span className="text-[10px] sm:text-xs font-headline text-zinc-200 mr-1">فراخ مزارع فريش</span>
                      </div>
                    </div>
                  </>
                )}

                {!animationDone && (
                  <button
                    onClick={() => timelineRef.current?.progress(1)}
                    className="absolute -bottom-4 left-1/2 -translate-x-1/2 text-zinc-500 hover:text-white text-xs font-headline transition-colors cursor-pointer px-3.5 py-1.5 rounded-full bg-black/60 border border-zinc-800 z-40"
                  >
                    تخطي الأنميشن ←
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};
