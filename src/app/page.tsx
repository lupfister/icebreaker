"use client";

import { useMemo, useRef, useCallback, useState, useEffect } from "react";
import { Params } from '@/types/webgl';
import { WebGLCanvas } from '@/components/WebGLCanvas';
import { useIcebreakers } from '@/hooks/useIcebreakers';
import { widontArray, widont } from '@/utils/widont';
 

export default function Page() {
  const inputRef = useRef<HTMLInputElement | null>(null);
  
  const [hasShattered, setHasShattered] = useState(false);
  const [showText, setShowText] = useState(false);
  const [visibleOptions, setVisibleOptions] = useState<boolean[]>([false, false, false]);
  const { current: currentIcebreaker, next: nextIcebreaker } = useIcebreakers();
  const [mousePosition, setMousePosition] = useState({ x: 0, y: 0 });
  const [isHovering, setIsHovering] = useState(false);
  const fishCursorRef = useRef<HTMLImageElement | null>(null);
  const atmosphereRef = useRef<HTMLDivElement | null>(null);
  // Spring animation state
  const rotationRef = useRef<number>(0);
  const velocityRef = useRef<number>(0);
  const targetRef = useRef<number>(0);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);
  // Atmosphere jitter loop state
  const atmRafRef = useRef<number | null>(null);
  const atmLastTsRef = useRef<number | null>(null);
  const atmStateRef = useRef({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    targetX: 0,
    targetY: 0,
    retargetTimer: 0,
  });
  // Ambient bob oscillator
  const ambientPhaseRef = useRef<number>(0);
  const ambientAmpRef = useRef<number>(0); // degrees

  const params = useMemo<Params>(
    () => ({
      gravity: 0.0,
      damping: 0.995, // Slightly less damping for more movement
      impulse: 6, // Increased impulse for more dramatic shattering (10% less strong)
      impulseRadius: 2, // Larger explosion radius
      // Layer control parameters
      layerCount: 3,
      layerOpacity: 1.0,
      layerSpacing: 0.1,
      enableBlending: true,
      currentActiveLayer: 0,
    }),
    []
  );

  const handleParamsChange = useCallback((updates: Partial<Params>) => {
    // Check if currentActiveLayer is being updated (indicating shattering occurred)
    if (updates.currentActiveLayer !== undefined) {
      // Set hasShattered to true whenever currentActiveLayer is updated (even if same value)
      // This indicates that explodeAt was called and shattering occurred
      setHasShattered(true);
      nextIcebreaker();
      
      // Reset visible options and start staggered animation
      setVisibleOptions([false, false, false]);
      setShowText(false);
      
      setTimeout(() => {
        setShowText(true);
        
        // Staggered fade-in with bouncy timing: faster overall
        setTimeout(() => setVisibleOptions(prev => [true, prev[1], prev[2]]), 50); // First option
        setTimeout(() => setVisibleOptions(prev => [prev[0], true, prev[2]]), 150); // Second option (faster)
        setTimeout(() => setVisibleOptions(prev => [prev[0], prev[1], true]), 200); // Third option (fastest)
      }, 50); // Initial delay for text fade-in
    }
    Object.assign(params, updates);
  }, [params, nextIcebreaker]);

  // GUI controls removed

  

  // Preload the fish cursor image
  useEffect(() => {
    const img = new Image();
    img.src = '/cursor-fish.png';
  }, []);

  // Custom cursor effect
  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      // Update position
      const prev = mousePosition;
      setMousePosition({ x: e.clientX, y: e.clientY });
      // Boost ambient amplitude slightly based on movement speed
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      const speed = Math.hypot(dx, dy);
      // Map speed to small degree bump; clamp amplitude to max
      const bump = Math.min(0.6, speed * 0.02);
      ambientAmpRef.current = Math.min(4.0, ambientAmpRef.current + bump);
      // If loop stopped due to inactivity, restart it
      if (rafRef.current === null) {
        rafRef.current = requestAnimationFrame(stepLoop);
      }
    };

    // Check initial mouse position on mount
    const checkInitialMousePosition = () => {
      const rect = document.querySelector('[data-layer-container]')?.getBoundingClientRect();
      if (rect) {
        const isInside = 
          mousePosition.x >= rect.left && 
          mousePosition.x <= rect.right && 
          mousePosition.y >= rect.top && 
          mousePosition.y <= rect.bottom;
        setIsHovering(isInside);
      }
    };

    document.addEventListener('mousemove', handleMouseMove);
    
    // Check initial position after a short delay to ensure DOM is ready
    setTimeout(checkInitialMousePosition, 100);

    return () => {
      document.removeEventListener('mousemove', handleMouseMove);
    };
  }, [mousePosition.x, mousePosition.y]);

  const stopRaf = () => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    lastTsRef.current = null;
  };

  const stepLoop = (ts: number) => {
    const img = fishCursorRef.current;
    if (!img) {
      stopRaf();
      return;
    }
    if (lastTsRef.current === null) lastTsRef.current = ts;
    const dtMs = Math.min(34, ts - lastTsRef.current);
    const dt = dtMs / 1000;
    lastTsRef.current = ts;

    // Smooth spring params (snappy but slightly restrained depth)
    const stiffness = 340; // fast response
    const damping = 23;    // slightly more damping to curb depth

    const x = rotationRef.current;
    const v = velocityRef.current;
    const target = targetRef.current;

    const force = -stiffness * (x - target) - damping * v;
    const accel = force; // mass = 1
    const newV = v + accel * dt;
    const newX = x + newV * dt;

    rotationRef.current = newX;
    velocityRef.current = newV;

    // Ambient bob update
    const baseFreq = 1.2; // Hz (slower oscillation)
    ambientPhaseRef.current += 2 * Math.PI * baseFreq * dt;
    // Gentle decay of amplitude over time
    const decay = Math.exp(-3.0 * dt); // faster decay so it stops sooner when idle
    ambientAmpRef.current *= decay;
    const ambient = Math.sin(ambientPhaseRef.current) * ambientAmpRef.current;

    img.style.transform = `translateZ(0) rotate(${newX + ambient}deg)`;

    const atRest = Math.abs(newX - target) < 0.1 && Math.abs(newV) < 0.1;
    const ambientDormant = Math.abs(ambientAmpRef.current) < 0.05;
    if (atRest && ambientDormant) {
      // No spring motion and ambient nearly zero: stop loop until next movement/click
      stopRaf();
      return;
    }
    rafRef.current = requestAnimationFrame(stepLoop);
  };

  const startSpring = () => {
    stopRaf();
    rafRef.current = requestAnimationFrame(stepLoop);
  };

  const handleCursorClick = () => {
    const img = fishCursorRef.current;
    if (!img) return;
    img.style.transformOrigin = '100% 100%';
    // Anticipation: a bit larger clockwise, then spring to -55, then spring back to 0
    rotationRef.current = 12;
    velocityRef.current = 0;
    targetRef.current = -55;
    startSpring();
    window.setTimeout(() => {
      targetRef.current = 0;
      if (rafRef.current === null) startSpring();
    }, 120);
  };

  // Atmosphere parallax smoothing loop
  const stepAtmosphere = useCallback((ts: number) => {
    const el = atmosphereRef.current;
    if (!el) {
      if (atmRafRef.current !== null) cancelAnimationFrame(atmRafRef.current);
      atmRafRef.current = null;
      atmLastTsRef.current = null;
      return;
    }

    if (atmLastTsRef.current === null) atmLastTsRef.current = ts;
    const dt = Math.min(0.05, (ts - atmLastTsRef.current) / 1000);
    atmLastTsRef.current = ts;

    const state = atmStateRef.current;
    const follow = 8; // higher = snappier
    state.x = state.x + (state.targetX - state.x) * follow * dt;
    state.y = state.y + (state.targetY - state.y) * follow * dt;

    el.style.setProperty('--atm-x', `${state.x.toFixed(1)}px`);
    el.style.setProperty('--atm-y', `${state.y.toFixed(1)}px`);

    const nearX = Math.abs(state.targetX - state.x) < 0.05;
    const nearY = Math.abs(state.targetY - state.y) < 0.05;
    if (nearX && nearY) {
      if (atmRafRef.current !== null) cancelAnimationFrame(atmRafRef.current);
      atmRafRef.current = null;
      atmLastTsRef.current = null;
      return;
    }

    atmRafRef.current = requestAnimationFrame(stepAtmosphere);
  }, []);

  const startAtmosphere = useCallback(() => {
    if (atmRafRef.current !== null) cancelAnimationFrame(atmRafRef.current);
    atmRafRef.current = requestAnimationFrame(stepAtmosphere);
  }, [stepAtmosphere]);

  // Atmosphere parallax: set target inverse to cursor with smoothing
  const handleAtmosphereParallax = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const nx = (e.clientX - rect.left) / rect.width;  // 0..1
    const ny = (e.clientY - rect.top) / rect.height;  // 0..1
    const amplitude = 3; // px movement range for large canvas
    const ox = -(nx - 0.5) * 2 * amplitude; // inverse from center
    const oy = -(ny - 0.5) * 2 * amplitude;
    atmStateRef.current.targetX = ox;
    atmStateRef.current.targetY = oy;
    if (atmRafRef.current === null) startAtmosphere();
  }, [startAtmosphere]);

  return (
    <main className="h-screen w-screen" style={{ backgroundColor: '#031019' }}>
      {/* Custom Fish Cursor (IMG + drop-shadow for proper alpha shadow) */}
      {isHovering && (
        <img
          ref={fishCursorRef}
          src="/cursor-fish.png"
          alt="fish cursor"
          draggable={false}
          aria-hidden
          className="fixed pointer-events-none z-50 select-none"
          style={{
            left: mousePosition.x - 12,
            top: mousePosition.y - 100,
            width: '160px',
            height: '160px',
            filter: 'drop-shadow(0 8px 16px rgba(0,0,0,0.35))',
            transform: 'translateZ(0) rotate(0deg)',
            transformOrigin: '100% 100%',
            willChange: 'transform',
          }}
        />
      )}
      
      <div 
        className="h-full w-full overflow-hidden relative fade-in"
        style={{ cursor: 'none' }}
        data-layer-container
        onMouseEnter={() => {
          setIsHovering(true);
          if (rafRef.current === null) startSpring();
        }}
        onMouseLeave={() => {
          setIsHovering(false);
          stopRaf();
          // Ease overlay back to center when leaving
          atmStateRef.current.targetX = 0;
          atmStateRef.current.targetY = 0;
          if (atmRafRef.current === null) {
            atmRafRef.current = requestAnimationFrame(stepAtmosphere);
          }
        }}
        onMouseDown={handleCursorClick}
        onMouseMove={handleAtmosphereParallax}
      >
        <WebGLCanvas 
          params={params} 
          onParamsChange={handleParamsChange}
        />
        
        {/* Text overlay that appears after any shatter */}
        <div
          className={`absolute inset-0 layer-text pointer-events-none ${
            hasShattered && showText ? 'opacity-100 transition-opacity duration-800 ease-[cubic-bezier(0.33,0,0.67,1)]' : 'opacity-0'
          }`}
          style={{
            zIndex: 20,
            fontFamily: 'Reddit Sans, sans-serif',
            fontSize: '18pt',
            color: 'white',
            padding: '20px',
            lineHeight: '1.4'
          }}
        >
          {hasShattered && showText ? (
            <div style={{ textAlign: 'center', maxWidth: '800px' }}>
              {widontArray(currentIcebreaker.map(text => 
                widont(text, { minLastSegmentChars: 16, maxJoinWords: 5 })
              )).map((icebreaker, index) => (
                <div 
                  key={index}
                  style={{ 
                    marginBottom: index < currentIcebreaker.length - 1 ? '128px' : '0',
                    opacity: visibleOptions[index] ? 1 : 0,
                    transform: visibleOptions[index]
                      ? 'translateY(0)'
                      : 'translateY(8px)',
                    transition: `opacity 0.6s cubic-bezier(0.22, 1, 0.36, 1), transform 0.6s cubic-bezier(0.22, 1, 0.36, 1)`,
                    transitionDelay: `${index * 0.05}s`
                  }}
                >
                  {icebreaker}
                </div>
              ))}
            </div>
          ) : null}
        </div>
        <div className="noise-overlay" />
        <div ref={atmosphereRef} className="atmosphere-overlay" />
      </div>
    </main>
  );
}

