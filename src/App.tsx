import { useState, useEffect } from 'react';
import { Navbar } from './components/Navbar';
import { Hero } from './components/Hero';
import { MarqueeTicker } from './components/MarqueeTicker';
import { BrandStory } from './components/BrandStory';
import { BestSellers } from './components/BestSellers';
import { MascotSection } from './components/MascotSection';
import { MatchDay } from './components/MatchDay';
import { LocationsSection } from './components/LocationsSection';
import { FinalCTA } from './components/FinalCTA';
import { Footer } from './components/Footer';
import { FullMenuPage } from './components/FullMenuPage';
import { OrderDrawer } from './components/OrderDrawer';
import type { CartItem } from './components/OrderDrawer';
import type { MenuItem } from './data/menu';
import { Phone, Flame, ArrowRight } from 'lucide-react';
import { playCrunchSound } from './utils/audio';

export function App() {
  const [currentView, setCurrentView] = useState<'home' | 'menu'>(() => {
    if (typeof window !== 'undefined' && window.location.hash === '#menu-full') {
      return 'menu';
    }
    return 'home';
  });
  const [isOrderOpen, setIsOrderOpen] = useState(false);
  const [showFloating, setShowFloating] = useState(false);

  // Floating mobile actions appear only after scrolling past the hero,
  // so they never cover the hero content.
  useEffect(() => {
    const onScroll = () => setShowFloating(window.scrollY > 500);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);
  const [cart, setCart] = useState<CartItem[]>([]);

  // Synchronize hash with currentView
  useEffect(() => {
    const handleHash = () => {
      if (window.location.hash === '#menu-full') {
        setCurrentView('menu');
      } else if (window.location.hash === '#home' || !window.location.hash) {
        setCurrentView('home');
      }
    };

    handleHash();
    window.addEventListener('hashchange', handleHash);
    return () => window.removeEventListener('hashchange', handleHash);
  }, []);

  const navigateToMenu = () => {
    window.location.hash = '#menu-full';
    setCurrentView('menu');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigateToHome = () => {
    window.location.hash = '#home';
    setCurrentView('home');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleAddToCart = (item: MenuItem) => {
    setCart((prev) => {
      const existing = prev.find((c) => c.item.id === item.id);
      if (existing) {
        return prev.map((c) =>
          c.item.id === item.id ? { ...c, quantity: c.quantity + 1 } : c
        );
      }
      return [...prev, { item, quantity: 1 }];
    });
  };

  const handleUpdateQuantity = (itemId: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((c) => {
          if (c.item.id === itemId) {
            const newQ = c.quantity + delta;
            return newQ > 0 ? { ...c, quantity: newQ } : null;
          }
          return c;
        })
        .filter(Boolean) as CartItem[]
    );
  };

  const handleRemoveItem = (itemId: string) => {
    setCart((prev) => prev.filter((c) => c.item.id !== itemId));
  };

  const handleClearCart = () => {
    setCart([]);
  };

  const totalCartCount = cart.reduce((acc, c) => acc + c.quantity, 0);

  return (
    <div className="min-h-screen bg-[#070709] text-white selection:bg-[#E60012] selection:text-white flex flex-col relative font-arabic">
      
      {currentView === 'menu' ? (
        /* ── DEDICATED FULL MENU PAGE VIEW ── */
        <FullMenuPage
          onBackToHome={navigateToHome}
          onOpenOrder={() => setIsOrderOpen(true)}
          onAddToCart={handleAddToCart}
          cartCount={totalCartCount}
        />
      ) : (
        /* ── INTERACTIVE HOMEPAGE VIEW ── */
        <>
          <Navbar
            onOpenOrder={() => setIsOrderOpen(true)}
            onNavigateMenu={navigateToMenu}
            cartCount={totalCartCount}
          />

          <main className="flex-grow">
            <Hero
              onOpenOrder={() => setIsOrderOpen(true)}
              onNavigateMenu={navigateToMenu}
            />
            <MarqueeTicker />
            <BrandStory />
            <BestSellers
              onAddToCart={handleAddToCart}
              onOpenOrder={() => setIsOrderOpen(true)}
              onNavigateMenu={navigateToMenu}
            />
            <MascotSection />
            <MatchDay onOpenOrder={() => setIsOrderOpen(true)} />
            <LocationsSection />
            <FinalCTA onOpenOrder={() => setIsOrderOpen(true)} />
          </main>

          <Footer onNavigateMenu={navigateToMenu} />
        </>
      )}

      {/* Global Order Checkout Drawer (Available across both pages) */}
      <OrderDrawer
        isOpen={isOrderOpen}
        onClose={() => setIsOrderOpen(false)}
        cart={cart}
        onUpdateQuantity={handleUpdateQuantity}
        onRemoveItem={handleRemoveItem}
        onClearCart={handleClearCart}
      />

      {/* Floating Action Button for Mobile */}
      <div className={`fixed bottom-6 left-4 sm:hidden z-40 flex flex-col gap-2.5 transition-all duration-300 ${showFloating ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-4 pointer-events-none'}`}>
        {currentView === 'home' && (
          <button
            onClick={() => {
              playCrunchSound();
              navigateToMenu();
            }}
            title="المنيو الكامل"
            className="w-12 h-12 rounded-full bg-red-950 border-2 border-[#E60012] flex items-center justify-center text-white shadow-xl cursor-pointer"
          >
            <ArrowRight className="w-5 h-5 text-yellow-300" />
          </button>
        )}

        <a
          href="tel:01010926702"
          onClick={playCrunchSound}
          aria-label="اتصل بالمطعم"
          className="w-12 h-12 rounded-full bg-zinc-900 border border-red-600 flex items-center justify-center text-white shadow-xl"
        >
          <Phone className="w-5 h-5 text-[#E60012]" />
        </a>

        <button
          onClick={() => {
            playCrunchSound();
            setIsOrderOpen(true);
          }}
          aria-label="افتح سلة الطلب"
          className="w-14 h-14 rounded-full bg-[#E60012] flex items-center justify-center text-white shadow-[0_0_25px_rgba(230,0,18,0.7)] relative cursor-pointer"
        >
          <Flame className="w-6 h-6 fill-white" />
          {totalCartCount > 0 && (
            <span className="absolute -top-1 -left-1 w-5 h-5 rounded-full bg-yellow-400 text-black text-xs font-black flex items-center justify-center">
              {totalCartCount}
            </span>
          )}
        </button>
      </div>
    </div>
  );
}

export default App;
