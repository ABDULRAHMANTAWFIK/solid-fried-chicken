import React, { useRef, useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { asset } from '../utils/asset';

gsap.registerPlugin(ScrollTrigger);

/* ──────────────────────────────────────────────────────────────
   BRAND IMPACT — Scene C
   Pure full-viewport black canvas with oversized typography.
   Scroll-scrubbed color shift and dramatic line reveals.
   ────────────────────────────────────────────────────────────── */

export const BrandImpact: React.FC = () => {
  const sectionRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mm = gsap.matchMedia();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const ctx = gsap.context(() => {

        // Background shifts from black → red → black during scroll
        const scrollTl = gsap.timeline({
          scrollTrigger: {
            trigger: sectionRef.current,
            start: 'top top',
            end: '+=150%',
            pin: true,
            pinSpacing: true,
            scrub: 1.5,
          },
        });

        scrollTl
          // Background goes red in the middle
          .to('.impact-bg', { backgroundColor: '#E60012', duration: 0.4 }, 0.1)
          .to('.impact-bg', { backgroundColor: '#070709', duration: 0.4 }, 0.6)
          // Word 1 exits up
          .to('.impact-word-1', { yPercent: -120, opacity: 0, duration: 0.3 }, 0.25)
          // Word 2 enters center then exits
          .fromTo('.impact-word-2',
            { yPercent: 120, opacity: 0 },
            { yPercent: 0, opacity: 1, duration: 0.3 }, 0.3)
          .to('.impact-word-2', { yPercent: -120, opacity: 0, duration: 0.3 }, 0.6)
          // Word 3 final slam
          .fromTo('.impact-word-3',
            { yPercent: 120, opacity: 0 },
            { yPercent: 0, opacity: 1, duration: 0.4, ease: 'power4.out' }, 0.65)
          // Mascot rises as anchor
          .fromTo('.impact-mascot',
            { scale: 0.3, opacity: 0 },
            { scale: 1, opacity: 0.12, duration: 0.5 }, 0.55)
          // Sub text fades in at end
          .fromTo('.impact-sub',
            { opacity: 0, y: 30 },
            { opacity: 1, y: 0, duration: 0.3 }, 0.78);

        // Entrance: first word clips up on scroll-in
        gsap.fromTo('.impact-word-1',
          { yPercent: 110 },
          {
            yPercent: 0,
            duration: 1,
            ease: 'power4.out',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 90%',
            },
          }
        );

      }, sectionRef);
      return () => ctx.revert();
    });

    return () => mm.revert();
  }, []);

  return (
    <section
      ref={sectionRef}
      className="relative h-screen overflow-hidden flex items-center justify-center"
    >
      {/* Background (color-animated) */}
      <div className="impact-bg absolute inset-0 bg-[#070709] transition-none" />

      {/* Film grain */}
      <div className="absolute inset-0 bg-grain opacity-30 pointer-events-none" />

      {/* Mascot watermark — rises during scroll */}
      <div className="impact-mascot absolute inset-0 flex items-center justify-center pointer-events-none select-none opacity-0">
        <img src={asset('solid_mascot.webp')} alt="" className="w-[70vw] max-w-[700px] filter invert" />
      </div>

      {/* Words — stacked, one visible at a time via GSAP */}
      <div className="relative z-10 w-full text-center px-4">

        {/* Word 1 */}
        <div className="impact-word-1 absolute inset-0 flex items-center justify-center">
          <div className="overflow-hidden">
            <h2 className="font-headline text-white" style={{ fontSize: 'clamp(4rem, 14vw, 16rem)', lineHeight: 0.9 }}>
              مش عادي.
            </h2>
          </div>
        </div>

        {/* Word 2 */}
        <div className="impact-word-2 absolute inset-0 flex items-center justify-center opacity-0">
          <h2 className="font-headline text-white" style={{ fontSize: 'clamp(4rem, 14vw, 16rem)', lineHeight: 0.9 }}>
            مش زيّه.
          </h2>
        </div>

        {/* Word 3 — final */}
        <div className="impact-word-3 absolute inset-0 flex flex-col items-center justify-center opacity-0 gap-4">
          <h2 className="font-headline text-white" style={{ fontSize: 'clamp(4rem, 14vw, 16rem)', lineHeight: 0.9 }}>
            سوليد.
          </h2>
          <p className="impact-sub font-headline text-zinc-300 opacity-0" style={{ fontSize: 'clamp(1rem, 2.5vw, 2rem)' }}>
            الطعم اللي ما تنساه.
          </p>
        </div>
      </div>
    </section>
  );
};
