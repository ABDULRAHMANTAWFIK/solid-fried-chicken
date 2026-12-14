import React, { useState, useRef, useCallback } from 'react';
import confetti from 'canvas-confetti';
import { ALL_MENU_ITEMS } from '../data/menu';
import type { MenuItem } from '../data/menu';
import { Flame, Plus, Check, Sparkles, ArrowLeft, ChevronLeft, ChevronRight } from 'lucide-react';
import { playCrunchSound } from '../utils/audio';

interface BestSellersProps {
  onAddToCart: (item: MenuItem) => void;
  onOpenOrder: () => void;
  onNavigateMenu?: () => void;
}

export const BestSellers: React.FC<BestSellersProps> = ({
  onAddToCart,
  onOpenOrder,
  onNavigateMenu,
}) => {
  const [spotlightIndex, setSpotlightIndex] = useState(0);
  const [addedId, setAddedId] = useState<string | null>(null);

  const sectionRef = useRef<HTMLDivElement>(null);

  // 5 Signature Flagship Items for the Spotlight
  const SPOTLIGHT_ITEMS = [
    ALL_MENU_ITEMS.find((i) => i.id === 'solid-box-combo') || ALL_MENU_ITEMS[2],
    ALL_MENU_ITEMS.find((i) => i.id === 'chicken-solid-monster') || ALL_MENU_ITEMS[16],
    ALL_MENU_ITEMS.find((i) => i.id === 'beef-bacon-burger') || ALL_MENU_ITEMS[20],
    ALL_MENU_ITEMS.find((i) => i.id === 'super-family-mix-12') || ALL_MENU_ITEMS[6],
    ALL_MENU_ITEMS.find((i) => i.id === 'crispy-fattah-bowl') || ALL_MENU_ITEMS[36],
  ];

  // 4 Curated Teaser Cards for the homepage "نبذة"
  const TEASER_ITEMS = [
    ALL_MENU_ITEMS.find((i) => i.id === 'dinner-box') || ALL_MENU_ITEMS[1],
    ALL_MENU_ITEMS.find((i) => i.id === 'strips-super-light-5') || ALL_MENU_ITEMS[9],
    ALL_MENU_ITEMS.find((i) => i.id === 'classic-beef-burger') || ALL_MENU_ITEMS[17],
    ALL_MENU_ITEMS.find((i) => i.id === 'negresco-pasta') || ALL_MENU_ITEMS[32],
  ];

  const currentSpotlight = SPOTLIGHT_ITEMS[spotlightIndex];

  const handleAdd = useCallback(
    (item: MenuItem, e: React.MouseEvent) => {
      e.stopPropagation();
      playCrunchSound();
      onAddToCart(item);
      setAddedId(item.id);

      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const x = (rect.left + rect.width / 2) / window.innerWidth;
      const y = (rect.top + rect.height / 2) / window.innerHeight;

      confetti({
        particleCount: 35,
        spread: 65,
        origin: { x, y },
        colors: ['#E60012', '#FF6B00', '#FFD700', '#ffffff'],
        disableForReducedMotion: true,
      });

      setTimeout(() => setAddedId(null), 1500);
    },
    [onAddToCart]
  );

  const nextSpotlight = () => {
    playCrunchSound();
    setSpotlightIndex((prev) => (prev + 1) % SPOTLIGHT_ITEMS.length);
  };

  const prevSpotlight = () => {
    playCrunchSound();
    setSpotlightIndex((prev) => (prev - 1 + SPOTLIGHT_ITEMS.length) % SPOTLIGHT_ITEMS.length);
  };

  return (
    <section
      id="menu"
      ref={sectionRef}
      className="relative py-28 sm:py-36 bg-[#070709] overflow-hidden"
    >
      {/* Background Ambience */}
      <div className="absolute top-1/4 right-0 w-[550px] h-[550px] bg-[#E60012]/12 blur-[180px] rounded-full pointer-events-none" />
      <div className="absolute bottom-1/3 left-0 w-[500px] h-[500px] bg-[#FF6B00]/10 blur-[170px] rounded-full pointer-events-none" />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 relative z-10">
        
        {/* Section Header */}
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 sm:mb-16 gap-6">
          <div>
            <div className="flex items-center gap-2 mb-3">
              <span className="w-8 h-1 bg-[#E60012] inline-block" />
              <span className="font-headline text-[#E60012] text-sm tracking-wide">
                نبذة عن أشهى الأطباق
              </span>
            </div>
            <h2 className="text-4xl sm:text-6xl md:text-7xl font-headline text-white leading-tight">
              اختيارات <span className="text-[#E60012]">الأكيلة المميزة</span>
            </h2>
          </div>

          <p className="max-w-md text-zinc-400 text-base sm:text-lg font-medium">
            تذوق أشهر ٥ وجبات بيعشقها زباين سوليد، أو تصفح المنيو الكامل الرسمي للاختيار من بين أكتر من ٦٠ صنف فريش.
          </p>
        </div>

        {/* ── 1. SPOTLIGHT HERO SHOWCASE ───────────────────────────── */}
        <div className="relative rounded-3xl bg-gradient-to-br from-zinc-900/95 via-zinc-950 to-black border-2 border-red-900/60 p-6 sm:p-10 mb-16 shadow-[0_20px_60px_rgba(230,0,18,0.25)] overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-[#E60012] to-transparent" />

          {/* Spotlight Tabs */}
          <div className="flex items-center justify-between border-b border-zinc-800 pb-5 mb-8 flex-wrap gap-4">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-yellow-400 animate-pulse" />
              <span className="font-headline text-lg text-white">وجبة الأسبوع المميزة</span>
            </div>

            <div className="flex items-center gap-2">
              {SPOTLIGHT_ITEMS.map((item, idx) => (
                <button
                  key={item.id}
                  onClick={() => {
                    playCrunchSound();
                    setSpotlightIndex(idx);
                  }}
                  className={`px-3.5 py-1.5 rounded-xl font-headline text-xs sm:text-sm transition-all cursor-pointer ${
                    spotlightIndex === idx
                      ? 'bg-[#E60012] text-white shadow-[0_0_15px_rgba(230,0,18,0.7)] scale-105'
                      : 'bg-zinc-800/80 text-zinc-400 hover:text-white'
                  }`}
                >
                  {item.name.split('(')[0]}
                </button>
              ))}
            </div>
          </div>

          {/* Spotlight Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">
            {/* Image Side */}
            <div className="lg:col-span-6 relative">
              <div className="relative rounded-2xl overflow-hidden border border-red-600/40 shadow-2xl h-[320px] sm:h-[400px] group">
                <img
                  src={currentSpotlight.image}
                  alt={currentSpotlight.name}
                  className="w-full h-full object-cover object-center transform group-hover:scale-105 transition-transform duration-700"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black via-black/20 to-transparent opacity-60" />

                {currentSpotlight.badge && (
                  <div className="absolute top-4 right-4 px-3.5 py-1.5 rounded-xl bg-[#E60012] text-white font-headline text-xs shadow-lg">
                    {currentSpotlight.badge}
                  </div>
                )}

                {currentSpotlight.pieces && (
                  <div className="absolute bottom-4 right-4 px-3.5 py-1.5 rounded-xl bg-black/80 backdrop-blur-md text-white font-headline text-xs border border-zinc-700">
                    {currentSpotlight.pieces}
                  </div>
                )}
              </div>
            </div>

            {/* Info Side */}
            <div className="lg:col-span-6 flex flex-col text-right">
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-headline text-[#FF6B00]" dir="ltr">
                  {currentSpotlight.englishSub}
                </span>

                <div className="flex items-center gap-1 bg-black/60 px-3 py-1 rounded-lg border border-zinc-800">
                  <span className="text-xs font-headline text-zinc-400 ml-1">الحرارة:</span>
                  {[...Array(3)].map((_, i) => (
                    <Flame
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < currentSpotlight.spiceLevel
                          ? 'text-[#E60012] fill-[#E60012]'
                          : 'text-zinc-600'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <h3 className="text-3xl sm:text-4xl lg:text-5xl font-headline text-white mb-3">
                {currentSpotlight.name}
              </h3>

              <p className="text-zinc-300 text-base sm:text-lg leading-relaxed mb-6 font-medium">
                {currentSpotlight.description}
              </p>

              <div className="flex items-center justify-between p-4 rounded-2xl bg-black/60 border border-zinc-800 mb-6">
                <div>
                  <span className="text-xs font-headline text-zinc-400 block mb-0.5">السعر</span>
                  <span className="font-headline text-3xl sm:text-4xl text-[#ff3344]">
                    {currentSpotlight.price}
                  </span>
                </div>

                <div className="text-left text-xs font-headline text-zinc-400">
                  <span className="block text-white font-bold">{currentSpotlight.calories}</span>
                  <span>تجهيز طازة فوري</span>
                </div>
              </div>

              <div className="flex items-center gap-4">
                <button
                  onClick={(e) => handleAdd(currentSpotlight, e)}
                  className={`flex-1 py-4 rounded-2xl font-headline text-lg sm:text-xl transition-all duration-300 flex items-center justify-center gap-2 cursor-pointer shadow-lg ${
                    addedId === currentSpotlight.id
                      ? 'bg-green-600 text-white scale-105'
                      : 'bg-[#E60012] hover:bg-[#ff1a2a] text-white shadow-[0_10px_30px_rgba(230,0,18,0.7)] hover:scale-102 active:scale-95'
                  }`}
                >
                  {addedId === currentSpotlight.id ? (
                    <>
                      <Check className="w-5 h-5 stroke-[3]" />
                      <span>تمت الإضافة للطلب!</span>
                    </>
                  ) : (
                    <>
                      <Plus className="w-5 h-5 stroke-[3]" />
                      <span>أضف للطلب الآن</span>
                    </>
                  )}
                </button>

                <div className="flex items-center gap-2">
                  <button
                    onClick={prevSpotlight}
                    aria-label="Previous"
                    className="p-3.5 rounded-2xl bg-zinc-800/80 hover:bg-zinc-700 text-white transition-all cursor-pointer border border-zinc-700"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                  <button
                    onClick={nextSpotlight}
                    aria-label="Next"
                    className="p-3.5 rounded-2xl bg-zinc-800/80 hover:bg-zinc-700 text-white transition-all cursor-pointer border border-zinc-700"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* ── 2. CURATED TEASER 4-CARDS (نبذة سريعة) ────────────────── */}
        <div className="mb-14">
          <div className="flex items-center justify-between mb-8 pb-3 border-b border-zinc-800">
            <h3 className="font-headline text-2xl text-white flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-[#E60012]" />
              <span>أصناف مختارة من كل قسم</span>
            </h3>
            <span className="text-xs font-headline text-zinc-400">
              مجرد عينة من المنيو الرسمي
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {TEASER_ITEMS.map((item) => (
              <div
                key={item.id}
                className="group relative rounded-3xl bg-zinc-900/80 border border-zinc-800 hover:border-[#E60012] transition-all duration-300 overflow-hidden flex flex-col justify-between shadow-xl hover:shadow-[0_15px_35px_rgba(230,0,18,0.25)] hover:-translate-y-1.5"
              >
                <div className="relative h-48 w-full overflow-hidden bg-black/60">
                  <img
                    src={item.image}
                    alt={item.name}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-700"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-zinc-950 via-transparent to-transparent opacity-80" />
                  
                  {item.badge && (
                    <div className="absolute top-3 right-3 px-2.5 py-1 rounded-xl bg-[#E60012] text-white font-headline text-[11px] shadow-md">
                      {item.badge}
                    </div>
                  )}

                  <div className="absolute bottom-2.5 right-3 text-[11px] font-headline text-zinc-300 bg-black/80 px-2 py-0.5 rounded-lg border border-zinc-800">
                    {item.category}
                  </div>
                </div>

                <div className="p-4 flex flex-col flex-grow justify-between">
                  <div>
                    <h4 className="font-headline text-lg text-white group-hover:text-[#E60012] transition-colors mb-0.5">
                      {item.name}
                    </h4>
                    <p className="text-zinc-400 text-xs line-clamp-2 leading-relaxed mb-4">
                      {item.description}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-zinc-800/80">
                    <span className="font-headline text-xl text-[#ff3344]">
                      {item.price}
                    </span>
                    <button
                      onClick={(e) => handleAdd(item, e)}
                      className={`px-3.5 py-1.5 rounded-xl font-headline text-xs transition-all flex items-center gap-1 cursor-pointer ${
                        addedId === item.id
                          ? 'bg-green-600 text-white'
                          : 'bg-[#E60012] hover:bg-[#ff1a2a] text-white'
                      }`}
                    >
                      {addedId === item.id ? (
                        <>
                          <Check className="w-3.5 h-3.5 stroke-[3]" />
                          <span>أُضيف!</span>
                        </>
                      ) : (
                        <>
                          <Plus className="w-3.5 h-3.5 stroke-[3]" />
                          <span>أضف</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* ── 3. MASSIVE HIGH-CONVERTING CTA TO DEDICATED MENU PAGE ─── */}
        <div className="relative rounded-3xl overflow-hidden p-8 sm:p-12 border-2 border-[#E60012] bg-gradient-to-r from-red-950/90 via-zinc-950 to-zinc-900 shadow-[0_20px_60px_rgba(230,0,18,0.4)] text-center flex flex-col items-center">
          <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-[#E60012]/30 border border-red-500/50 text-white text-xs font-headline mb-4">
            <Sparkles className="w-4 h-4 text-yellow-300" />
            <span>المنيو الكامل يضم أكثر من ٦٠ صنفاً بالأسعار الرسمية</span>
          </div>

          <h3 className="font-headline text-3xl sm:text-5xl text-white mb-4">
            عاوز تشوف كل أصناف الفراخ والبرجر والباستا والرول؟
          </h3>

          <p className="max-w-xl text-zinc-300 text-sm sm:text-base mb-8 font-medium">
            فتحنا صفحة متكاملة مخصصة للمنيو تتيح لك البحث في الأصناف، فلترة درجات الشطة، واختيار أحجام السنجل والدبل لكل ساندوتش.
          </p>

          <div className="flex flex-col sm:flex-row items-center gap-4">
            <button
              onClick={() => {
                playCrunchSound();
                if (onNavigateMenu) onNavigateMenu();
              }}
              className="px-10 py-5 rounded-2xl bg-gradient-to-r from-[#E60012] via-[#ff1a2d] to-[#cc0010] text-white font-headline text-xl sm:text-2xl shadow-[0_15px_45px_rgba(230,0,18,0.8)] hover:scale-105 active:scale-95 transition-all duration-300 cursor-pointer flex items-center gap-3 border border-red-400/50 group"
            >
              <span>افتح المنيو الكامل الرسمي (٦٠+ صنف)</span>
              <ArrowLeft className="w-6 h-6 group-hover:-translate-x-2 transition-transform" />
            </button>

            <button
              onClick={() => {
                playCrunchSound();
                onOpenOrder();
              }}
              className="px-8 py-5 rounded-2xl bg-zinc-900/90 hover:bg-zinc-800 text-white font-headline text-lg border border-zinc-700 hover:border-[#E60012] transition-all cursor-pointer"
            >
              اطلب دليفري فوراً
            </button>
          </div>
        </div>

      </div>
    </section>
  );
};
