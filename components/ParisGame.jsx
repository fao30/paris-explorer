'use client';
import { useEffect, useRef } from 'react';

export default function ParisGame() {
  const ref = useRef(null);

  useEffect(() => {
    let game = null;
    let cancelled = false;
    // three.js hanya jalan di browser, jadi modul game dimuat di sini
    import('../lib/game.js').then(({ startGame }) => {
      if (cancelled || !ref.current) return;
      game = startGame(ref.current, { assetBase: '/models/', dataBase: '/zones/' });
    });
    return () => {
      cancelled = true;
      game?.dispose();
    };
  }, []);

  return <div ref={ref} className="game" />;
}
