import React, { useEffect, useState } from 'react';
import { CheckCircle2, Coins, ShoppingBag } from 'lucide-react';
import { SHOP_ITEMS } from '../../../../shared/gameData';
import { useGameStore } from '../../store/useGameStore';

export const ShopOverlay: React.FC = () => {
  const snapshot = useGameStore((s) => s.snapshot);
  const myId = useGameStore((s) => s.myId);
  const buyShopItem = useGameStore((s) => s.buyShopItem);
  const markShopReady = useGameStore((s) => s.markShopReady);

  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  if (!snapshot || snapshot.phase !== 'intermission_shop' || !snapshot.shopState) {
    return null;
  }

  const me = snapshot.players.find((p) => p.id === myId);
  if (!me) return null;

  const { items, endsAt, readyPlayerIds } = snapshot.shopState;
  const secsLeft = Math.max(0, Math.ceil((endsAt - now) / 1000));
  const isReady = myId ? readyPlayerIds.includes(myId) : false;
  const fullSlots = me.inventory.every((s) => s !== null);

  return (
    <div className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
      <div className="max-w-3xl w-full rounded-3xl bg-[#1c1411] border border-amber-500/40 p-6 shadow-2xl">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-amber-300">
              <ShoppingBag className="w-4 h-4" />
              Clockmaker&apos;s Lift Shop • {secsLeft}s
            </div>
            <h2 className="text-2xl font-black text-amber-50">
              Stock Up Before Floor {snapshot.floor + 1}
            </h2>
          </div>

          <div className="px-4 py-2 rounded-xl bg-black/45 border border-amber-500/35 flex items-center gap-2 text-amber-300 font-black">
            <Coins className="w-4 h-4" />
            {me.brassTokens} Brass
          </div>
        </div>

        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          {items.map((itemId) => {
            const item = SHOP_ITEMS[itemId];
            const canAfford = me.brassTokens >= item.cost && !fullSlots;
            return (
              <div
                key={itemId}
                className="p-4 rounded-2xl bg-black/35 border border-amber-500/25 flex items-center justify-between gap-3"
              >
                <div>
                  <h3 className="text-sm font-black text-amber-100">{item.name}</h3>
                  <p className="text-xs text-amber-200/75 mt-0.5">{item.description}</p>
                </div>
                <button
                  disabled={!canAfford}
                  onClick={() => buyShopItem(itemId)}
                  className="shrink-0 px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-40 text-black font-bold text-xs"
                >
                  {item.cost} Brass
                </button>
              </div>
            );
          })}
        </div>

        {/* Current 3-Slot Satchel + Ready */}
        <div className="mt-5 pt-4 border-t border-amber-500/20 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-xs text-amber-200/80">
            <span>Satchel:</span>
            {me.inventory.map((slot, i) => (
              <span
                key={i}
                className="px-2.5 py-1 rounded-lg bg-black/50 border border-amber-500/25 text-amber-100 font-semibold"
              >
                {slot ? SHOP_ITEMS[slot].name : `Slot ${i + 1}`}
              </span>
            ))}
          </div>

          <button
            disabled={isReady}
            onClick={markShopReady}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-black font-black text-sm"
          >
            <CheckCircle2 className="w-4 h-4" />
            {isReady ? 'Waiting for Team...' : 'Ready for Next Floor'}
          </button>
        </div>
      </div>
    </div>
  );
};
