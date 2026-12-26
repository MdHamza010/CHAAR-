import React, { useState } from 'react';
import { Coffee, Croissant, Leaf, Snowflake, UtensilsCrossed } from 'lucide-react';
import {
  CATEGORY_EDITORIAL_TINT,
  formatCurrency,
} from '../data/starterMenu';
import { CATEGORY_LABELS, type MenuCategory, type MenuItem } from '../types/cafe';

interface MenuCardProps {
  item: MenuItem;
  onSelect: (item: MenuItem) => void;
  onQuickAdd: (item: MenuItem) => void;
}

function EditorialArtGlyph({ category }: { category: MenuCategory }) {
  const iconClass = 'w-7 h-7 stroke-[1.25] opacity-70';
  switch (category) {
    case 'espresso':
    case 'brew':
      return <Coffee className={iconClass} />;
    case 'cold':
      return <Snowflake className={iconClass} />;
    case 'tea':
      return <Leaf className={iconClass} />;
    case 'bakery':
      return <Croissant className={iconClass} />;
    case 'kitchen':
      return <UtensilsCrossed className={iconClass} />;
  }
}

export function MenuCard({ item, onSelect, onQuickAdd }: MenuCardProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const showPhoto = Boolean(item.imageUrl) && !imgFailed;
  const tintClass = CATEGORY_EDITORIAL_TINT[item.category];

  return (
    <article className="group flex flex-col bg-white border border-[#E4E2DC] rounded-lg overflow-hidden transition-transform duration-200 hover:-translate-y-0.5">
      <button
        type="button"
        onClick={() => onSelect(item)}
        className="relative aspect-[4/3] w-full overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#1B4332]"
        aria-label={`Customize ${item.name}`}
      >
        {showPhoto ? (
          <img
            src={item.imageUrl}
            alt={item.name}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className={`w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.03] ${
              item.available ? '' : 'opacity-50 grayscale'
            }`}
          />
        ) : (
          <div
            className={`w-full h-full p-6 flex flex-col justify-between ${tintClass} ${
              item.available ? '' : 'opacity-60'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium tracking-wide opacity-75">
                {CATEGORY_LABELS[item.category]}
              </span>
              <EditorialArtGlyph category={item.category} />
            </div>
            <div>
              <p className="font-display text-xl leading-snug font-medium mb-1.5">
                {item.name}
              </p>
              {item.tastingNotes && (
                <p className="text-xs leading-relaxed opacity-80">
                  {item.tastingNotes}
                </p>
              )}
            </div>
          </div>
        )}
      </button>

      <div className="p-5 flex-1 flex flex-col">
        <div className="flex items-center gap-2 text-xs text-[#5F5D57] mb-1.5">
          <span>{CATEGORY_LABELS[item.category]}</span>
          <span aria-hidden="true">·</span>
          <span className="tabular-nums">{item.prepMinutes} min</span>
          {!item.available && (
            <>
              <span aria-hidden="true">·</span>
              <span className="text-[#991B1B] font-medium">Sold out</span>
            </>
          )}
        </div>

        <button
          type="button"
          onClick={() => onSelect(item)}
          className="text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1B4332] rounded-sm"
        >
          <h3 className="font-display text-lg font-medium text-[#141312] leading-snug group-hover:text-[#1B4332] transition-colors">
            {item.name}
          </h3>
        </button>

        <p className="text-sm text-[#5F5D57] leading-relaxed mt-2 line-clamp-2">
          {item.description}
        </p>

        {item.dietaryTags.length > 0 && (
          <p className="text-xs text-[#5F5D57] mt-3">
            {item.dietaryTags.join(' · ')}
          </p>
        )}

        <div className="mt-auto pt-4 flex items-center justify-between gap-3 border-t border-[#F1F0EC]">
          <span className="font-mono text-sm font-medium text-[#141312] tabular-nums">
            {formatCurrency(item.priceCents)}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={!item.available}
              onClick={() => onSelect(item)}
              className="px-3 py-1.5 text-xs font-medium text-[#141312] border border-[#E4E2DC] rounded-md hover:border-[#141312] transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              Options
            </button>
            <button
              type="button"
              disabled={!item.available}
              onClick={() => onQuickAdd(item)}
              className="px-3.5 py-1.5 text-xs font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] transition-colors disabled:opacity-40 disabled:cursor-not-allowed whitespace-nowrap shrink-0"
            >
              {item.available ? 'Add' : 'Unavailable'}
            </button>
          </div>
        </div>
      </div>
    </article>
  );
}
