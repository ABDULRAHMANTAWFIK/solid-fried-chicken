import React, { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import confetti from 'canvas-confetti';
import { Flame, Shield, Volume2, Sparkles } from 'lucide-react';
import { playCrunchSound } from '../utils/audio';
import { asset } from '../utils/asset';

gsap.registerPlugin(ScrollTrigger);

export const MascotSection: React.FC = () => {
  const sectionRef = useRef<HTMLDivElement>(null);
  const mascotRef = useRef<HTMLImageElement>(null);
  const ringRef = useRef<HTMLDivElement>(null);
  const [crowCount, setCrowCount] = useState(0);

  useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {
        // Rotating dashed aura
        gsap.to(ringRef.current, {
          rotation: -360,
          duration: 35,
          repeat: -1,
          ease: 'none',
        });

        // Mascot zoom in on scroll
        gsap.fromTo(
          mascotRef.current,
          { y: 40, opacity: 0, scale: 0.8 },
          {
            y: 0,
            opacity: 1,
            scale: 1,
            duration: 1,
            ease: 'back.out(1.4)',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 75%',
            },
          }
        );

        // Continuous subtle breathing float
        gsap.to(mascotRef.current, {
          y: -14,
          duration: 3,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
          delay: 1.2,
        });

        // Feature cards reveal
        gsap.fromTo(
          '.mascot-pillar-card',
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            stagger: 0.1,
            duration: 0.7,
            ease: 'power3.out',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 65%',
            },
          }
        );
      }, sectionRef);

      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  const handleCrow = (e: React.MouseEvent) => {
    playCrunchSound();
    setCrowCount((prev) => prev + 1);

    gsap
      .timeline()
      .to(mascotRef.current, { scale: 1.25, rotation: -8, duration: 0.12, ease: 'power2.out' })
      .to(mascotRef.current, { scale: 1, rotation: 0, duration: 0.4, ease: 'elastic.out(1, 0.4)' });

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
    confetti({
      particleCount: 45,
      spread: 80,
      origin: {
        x: (rect.left + rect.width / 2) / window.innerWidth,
        y: (rect.top + rect.height / 2) / window.innerHeight,
      },
      colors: ['#E60012', '#FF4D00', '#FFD700', '#ffffff'],
      disableForReducedMotion: true,
    });
  };

  const PILLARS = [
    {
      icon: <Flame className="w-6 h-6 text-[#E60012] fill-[#E60012]" />,
      title: 'تتبيلة متجربة ومضمونة',
      body: 'ميكس بهارات ونقع مدروس ٤٨ ساعة يخلي كل قطعة فراخ فيها نكهة وطعم مميز واصل لحد العظم.',
    },
    {
      icon: <Shield className="w-6 h-6 text-[#E60012]" />,
      title: 'نضافة وجودة اللحم',
      body: 'بنتعامل مع فراخ مزارع فريش فقط، بدون أي لحوم بايتة أو فراخ مجمدة رديئة، ونضافة على أعلى مستوى.',
    },
    {
      icon: <Sparkles className="w-6 h-6 text-yellow-400" />,
      title: 'محبوب في كل قعدة',
      body: 'سواء قعدة صحاب بالليل أو عزومة في البيت، أكل سوليد دايماً يشرفك ويكفي الكل مع الصوصات.',
    },
    {
      icon: <span className="font-headline text-xl text-[#E60012]">١٠٠٪</span>,
      title: 'براند مصري نتشرف بيه',
      body: 'بنكبر بثقة زبايننا ومحبتهم للطعم، ومكملين في التوسع عشان نوصل لكل مكان في مصر.',
    },
  ];

  return (
    <section
      id="mascot"
      ref={sectionRef}
      className="relative py-28 sm:py-36 bg-gradient-to-b from-[#070709] via-red-950/20 to-[#070709] overflow-hidden border-y border-red-950/40"
    >
      {/* Background Volumetric Glow */}
      <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[600px] sm:w-[800px] h-[600px] bg-[#E60012]/15 blur-[180px] rounded-full pointer-events-none" />

      {/* Background Watermark Text */}
      <div className="absolute top-1/2 left-0 right-0 -translate-y-1/2 flex justify-center pointer-events-none select-none overflow-hidden opacity-[0.03]">
        <span className="font-headline text-[16vw] text-white tracking-widest whitespace-nowrap">
          SOLID CHICKEN
        </span>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Title */}
        <div className="text-center max-w-3xl mx-auto mb-16 sm:mb-20">
          <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-950/70 border border-[#E60012]/50 text-[#ff4d5a] text-xs sm:text-sm font-headline mb-4 shadow-md">
            <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
            <span>شعار سوليد الأصلي 🐔</span>
          </div>

          <h2
            className="font-headline text-white leading-tight mb-5"
            style={{ fontSize: 'clamp(2.4rem, 5vw, 4.5rem)' }}
          >
            شعار سوليد..{' '}
            <span className="text-[#E60012]">
              علامة الجودة اللي تثق فيها
            </span>
          </h2>

          <p className="text-zinc-300 text-base sm:text-lg font-medium leading-relaxed">
            لوجو الديك بالنسبة لنا مش مجرد رسمة على العلبة.. ده التزام حقيقي بنضافة الأكل وجودة الطعم. أول ما تلمح شعار سوليد، اتأكد إن وجبتك معمولالك بكل أمانة: فراخ طازة، بطاطس مقرمشة، وصوصات محبوشة على أصولها.
          </p>
        </div>

        {/* Mascot Center Stage Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          
          {/* Right Feature Pillars (in RTL) */}
          <div className="lg:col-span-3 space-y-5 order-2 lg:order-1">
            {PILLARS.slice(0, 2).map((p) => (
              <div
                key={p.title}
                className="mascot-pillar-card p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 backdrop-blur-md hover:border-[#E60012]/60 transition-colors"
              >
                <div className="w-12 h-12 rounded-2xl bg-red-950/70 border border-red-700/50 flex items-center justify-center mb-3.5">
                  {p.icon}
                </div>
                <h4 className="font-headline text-xl text-white mb-1.5">{p.title}</h4>
                <p className="text-xs text-zinc-400 leading-relaxed font-medium">{p.body}</p>
              </div>
            ))}
          </div>

          {/* Center Mascot Showcase with Orbiting Rings */}
          <div className="lg:col-span-6 flex flex-col items-center justify-center relative order-1 lg:order-2 py-4">
            <div
              ref={ringRef}
              className="absolute w-[320px] sm:w-[440px] h-[320px] sm:h-[440px] rounded-full border-2 border-dashed border-[#E60012]/35 pointer-events-none"
            />
            <div className="absolute w-[260px] sm:w-[360px] h-[260px] sm:h-[360px] rounded-full border border-red-500/20 bg-red-900/10 backdrop-blur-sm pointer-events-none" />

            <div className="relative z-10 p-6 flex flex-col items-center">
              <img
                ref={mascotRef}
                src={asset('solid_mascot.webp')}
                alt="شعار سوليد فرايد تشيكن"
                className="w-56 sm:w-72 md:w-80 h-auto object-contain drop-shadow-[0_0_50px_rgba(230,0,18,0.85)] filter hover:brightness-110 transition-all cursor-pointer select-none"
                onClick={handleCrow}
                title="اضغط لتجربة صوت القرمشة!"
              />

              <img
                src={asset('solid_text.webp')}
                alt="لوجو سوليد"
                className="w-44 sm:w-56 h-auto object-contain mt-4 drop-shadow-[0_0_20px_rgba(230,0,18,0.6)]"
              />

              {/* Natural Button */}
              <button
                onClick={handleCrow}
                className="mt-7 px-8 py-3.5 rounded-full bg-gradient-to-r from-[#E60012] via-[#f50013] to-[#FF6B00] text-white font-headline text-base shadow-[0_0_30px_rgba(230,0,18,0.65)] hover:scale-108 active:scale-95 transition-all duration-300 flex items-center gap-2.5 cursor-pointer border border-yellow-400/40"
              >
                <Volume2 className="w-5 h-5" />
                <span>سمّع صوت القرمشة 🍗</span>
                {crowCount > 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-white text-black font-black text-xs mr-1">
                    {crowCount}
                  </span>
                )}
              </button>
            </div>
          </div>

          {/* Left Feature Pillars (in RTL) */}
          <div className="lg:col-span-3 space-y-5 order-3">
            {PILLARS.slice(2).map((p) => (
              <div
                key={p.title}
                className="mascot-pillar-card p-6 rounded-3xl bg-zinc-900/80 border border-zinc-800 backdrop-blur-md hover:border-[#E60012]/60 transition-colors"
              >
                <div className="w-12 h-12 rounded-2xl bg-red-950/70 border border-red-700/50 flex items-center justify-center mb-3.5">
                  {p.icon}
                </div>
                <h4 className="font-headline text-xl text-white mb-1.5">{p.title}</h4>
                <p className="text-xs text-zinc-400 leading-relaxed font-medium">{p.body}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
