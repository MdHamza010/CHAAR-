import React, { useMemo, useState } from 'react';
import { Minus, Plus, X } from 'lucide-react';
import {
  CATEGORY_EDITORIAL_TINT,
  formatCurrency,
  isDrinkCategory,
} from '../data/starterMenu';
import {
  BLUEPRINT_LIMITS,
  CATEGORY_LABELS,
  type CartItem,
  type DrinkSize,
  type DrinkTemp,
  type MenuItem,
} from '../types/cafe';

interface ItemDetailModalProps {
  item: MenuItem;
  onClose: () => void;
  onAddToCart: (entry: CartItem) => void;
}

const MILK_OPTIONS: { label: string; upchargeCents: number }[] = [
  { label: 'Whole Milk', upchargeCents: 0 },
  { label: 'Oat Milk', upchargeCents: 65 },
  { label: 'Almond Milk', upchargeCents: 65 },
  { label: 'No Milk', upchargeCents: 0 },
];

export function ItemDetailModal({ item, onClose, onAddToCart }: ItemDetailModalProps) {
  const isDrink = isDrinkCategory(item.category);
  const [size, setSize] = useState<DrinkSize>(isDrink ? 'Regular' : 'Single');
  const [milk, setMilk] = useState<string>(
    item.category === 'brew' || item.category === 'cold' ? 'No Milk' : isDrink ? 'Whole Milk' : 'None',
  );
  const [temperature, setTemperature] = useState<DrinkTemp>(
    item.category === 'cold' ? 'Iced' : isDrink ? 'Hot' : 'Standard',
  );
  const [quantity, setQuantity] = useState(1);
  const [itemNotes, setItemNotes] = useState('');
  const [imgFailed, setImgFailed] = useState(false);

  const unitPriceCents = useMemo(() => {
    let extra = 0;
    if (isDrink && size === 'Large') extra += 75;
    if (isDrink) {
      const milkOption = MILK_OPTIONS.find((m) => m.label === milk);
      if (milkOption) extra += milkOption.upchargeCents;
    }
    return item.priceCents + extra;
  }, [isDrink, item.priceCents, milk, size]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedNotes = itemNotes.trim().slice(0, BLUEPRINT_LIMITS.maxItemNotesLength);
    const cartKey = `${item.id}__${size}__${milk}__${temperature}__${trimmedNotes}`;
    onAddToCart({
      cartKey,
      menuItemId: item.id,
      name: item.name,
      category: item.category,
      unitPriceCents,
      quantity,
      size,
      milk: isDrink ? milk : 'None',
      temperature: isDrink ? temperature : 'Standard',
      itemNotes: trimmedNotes,
      imageUrl: item.imageUrl,
    });
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141312]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={`Customize ${item.name}`}
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-2xl max-h-[90vh] overflow-y-auto bg-white border border-[#E4E2DC] rounded-lg"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close customization dialog"
          className="absolute top-4 right-4 z-10 w-9 h-9 flex items-center justify-center rounded-md bg-white/95 border border-[#E4E2DC] text-[#141312] hover:bg-[#F1F0EC] transition-colors"
        >
          <X className="w-4 h-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-2">
          <div className="aspect-[4/3] md:aspect-auto md:min-h-[340px] w-full overflow-hidden">
            {item.imageUrl && !imgFailed ? (
              <img
                src={item.imageUrl}
                alt={item.name}
                referrerPolicy="no-referrer"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div
                className={`w-full h-full p-8 flex flex-col justify-between ${CATEGORY_EDITORIAL_TINT[item.category]}`}
              >
                <span className="text-xs font-medium opacity-75">
                  {CATEGORY_LABELS[item.category]}
                </span>
                <div>
                  <h4 className="font-display text-2xl font-medium mb-2">{item.name}</h4>
                  {item.tastingNotes && (
                    <p className="text-sm opacity-80 leading-relaxed">{item.tastingNotes}</p>
                  )}
                </div>
              </div>
            )}
          </div>

          <form onSubmit={handleSubmit} className="p-6 flex flex-col gap-5">
            <div>
              <p className="text-xs text-[#5F5D57] mb-1">
                {CATEGORY_LABELS[item.category]} · {item.prepMinutes} min prep
              </p>
              <h2 className="font-display text-2xl font-medium text-[#141312] leading-tight">
                {item.name}
              </h2>
              <p className="text-sm text-[#5F5D57] mt-2 leading-relaxed">{item.description}</p>
              {item.tastingNotes && (
                <p className="text-xs text-[#1B4332] mt-2">Notes: {item.tastingNotes}</p>
              )}
            </div>

            {isDrink && (
              <>
                <div>
                  <span className="block text-xs font-medium text-[#141312] mb-2">Size</span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Regular', 'Large'] as DrinkSize[]).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setSize(option)}
                        className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                          size === option
                            ? 'bg-[#1B4332] text-white border-[#1B4332]'
                            : 'bg-white text-[#141312] border-[#E4E2DC] hover:border-[#141312]'
                        }`}
                      >
                        {option === 'Large' ? 'Large (+$0.75)' : 'Regular'}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#141312] mb-2">
                    Temperature
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {(['Hot', 'Iced'] as DrinkTemp[]).map((option) => (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setTemperature(option)}
                        className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors whitespace-nowrap ${
                          temperature === option
                            ? 'bg-[#1B4332] text-white border-[#1B4332]'
                            : 'bg-white text-[#141312] border-[#E4E2DC] hover:border-[#141312]'
                        }`}
                      >
                        {option}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#141312] mb-2">Milk</span>
                  <div className="grid grid-cols-2 gap-2">
                    {MILK_OPTIONS.map((option) => (
                      <button
                        key={option.label}
                        type="button"
                        onClick={() => setMilk(option.label)}
                        className={`px-3 py-2 text-xs font-medium rounded-md border transition-colors text-left truncate ${
                          milk === option.label
                            ? 'bg-[#1B4332] text-white border-[#1B4332]'
                            : 'bg-white text-[#141312] border-[#E4E2DC] hover:border-[#141312]'
                        }`}
                      >
                        {option.label}
                        {option.upchargeCents > 0 ? ' +$0.65' : ''}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div>
              <label
                htmlFor="item-notes-input"
                className="block text-xs font-medium text-[#141312] mb-1.5"
              >
                Special instructions (optional)
              </label>
              <input
                id="item-notes-input"
                type="text"
                maxLength={BLUEPRINT_LIMITS.maxItemNotesLength}
                value={itemNotes}
                onChange={(e) => setItemNotes(e.target.value)}
                placeholder={isDrink ? 'Extra hot, light ice, half sweet...' : 'Warmed, sauce on side...'}
                className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md text-[#141312] placeholder:text-[#8E8B84] focus:outline-none focus:border-[#1B4332]"
              />
            </div>

            <div className="mt-auto pt-3 border-t border-[#E4E2DC] flex items-center gap-3">
              <div className="flex items-center border border-[#E4E2DC] rounded-md">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="w-9 h-10 flex items-center justify-center text-[#141312] hover:bg-[#F1F0EC]"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="w-8 text-center font-mono text-sm tabular-nums">{quantity}</span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.min(BLUEPRINT_LIMITS.maxQuantity, q + 1))}
                  aria-label="Increase quantity"
                  className="w-9 h-10 flex items-center justify-center text-[#141312] hover:bg-[#F1F0EC]"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </div>
              <button
                type="submit"
                disabled={!item.available}
                className="flex-1 h-10 px-4 text-sm font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] transition-colors disabled:opacity-40 whitespace-nowrap font-mono tabular-nums"
              >
                Add to Bag · {formatCurrency(unitPriceCents * quantity)}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
