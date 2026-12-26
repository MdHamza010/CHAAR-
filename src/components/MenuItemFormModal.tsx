import React, { useState } from 'react';
import { X } from 'lucide-react';
import {
  BLUEPRINT_LIMITS,
  CATEGORY_LABELS,
  type MenuCategory,
  type MenuItem,
  type MenuItemDraft,
} from '../types/cafe';

interface MenuItemFormModalProps {
  existingItem: MenuItem | null;
  nextSortOrder: number;
  onClose: () => void;
  onSave: (draft: MenuItemDraft) => Promise<void>;
}

const IMAGE_PRESETS = [
  { label: 'Editorial Card (No Photo)', value: '' },
  { label: 'Flat White', value: '/src/assets/images/menu_flat_white_1798308146283.jpg' },
  { label: 'Iced Matcha', value: '/src/assets/images/menu_iced_matcha_1798308145556.jpg' },
  { label: 'Cold Brew', value: '/src/assets/images/menu_cold_brew_1798308146799.jpg' },
  { label: 'Almond Croissant', value: '/src/assets/images/menu_almond_croissant_1798308147649.jpg' },
  { label: 'Avocado Tartine', value: '/src/assets/images/menu_avocado_tartine_1798308146418.jpg' },
];

export function MenuItemFormModal({
  existingItem,
  nextSortOrder,
  onClose,
  onSave,
}: MenuItemFormModalProps) {
  const [name, setName] = useState(existingItem?.name ?? '');
  const [category, setCategory] = useState<MenuCategory>(existingItem?.category ?? 'espresso');
  const [description, setDescription] = useState(existingItem?.description ?? '');
  const [tastingNotes, setTastingNotes] = useState(existingItem?.tastingNotes ?? '');
  const [priceDollars, setPriceDollars] = useState(
    existingItem ? (existingItem.priceCents / 100).toFixed(2) : '5.50',
  );
  const [prepMinutes, setPrepMinutes] = useState(String(existingItem?.prepMinutes ?? 4));
  const [sortOrder, setSortOrder] = useState(String(existingItem?.sortOrder ?? nextSortOrder));
  const [tagsInput, setTagsInput] = useState(existingItem?.dietaryTags.join(', ') ?? '');
  const [imageUrl, setImageUrl] = useState(existingItem?.imageUrl ?? '');
  const [available, setAvailable] = useState(existingItem?.available ?? true);
  const [featured, setFeatured] = useState(existingItem?.featured ?? false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const parsedDollars = Number.parseFloat(priceDollars);
    if (Number.isNaN(parsedDollars) || parsedDollars < 0.5 || parsedDollars > 500) {
      setError('Enter a valid price between $0.50 and $500.00.');
      return;
    }
    const parsedPrep = Number.parseInt(prepMinutes, 10);
    if (Number.isNaN(parsedPrep) || parsedPrep < 1 || parsedPrep > 60) {
      setError('Prep time must be between 1 and 60 minutes.');
      return;
    }

    const dietaryTags = tagsInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean)
      .slice(0, BLUEPRINT_LIMITS.maxDietaryTags);

    setSaving(true);
    try {
      await onSave({
        id: existingItem?.id,
        name: name.trim(),
        category,
        description: description.trim(),
        tastingNotes: tastingNotes.trim(),
        priceCents: Math.round(parsedDollars * 100),
        imageUrl: imageUrl.trim(),
        dietaryTags,
        available,
        featured,
        prepMinutes: parsedPrep,
        sortOrder: Number.parseInt(sortOrder, 10) || nextSortOrder,
      });
      onClose();
    } catch {
      setError('Could not save menu item. Please check all fields and try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#141312]/45 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={existingItem ? `Edit ${existingItem.name}` : 'Add menu item'}
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-lg max-h-[90vh] overflow-y-auto bg-white border border-[#E4E2DC] rounded-lg"
      >
        <div className="px-6 py-4 border-b border-[#E4E2DC] flex items-center justify-between">
          <h2 className="font-display text-xl font-medium text-[#141312]">
            {existingItem ? 'Edit Menu Item' : 'New Menu Item'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="w-8 h-8 flex items-center justify-center rounded-md border border-[#E4E2DC] text-[#141312] hover:bg-[#F1F0EC]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="mi-name" className="block text-xs font-medium text-[#141312] mb-1">
                Item name
              </label>
              <input
                id="mi-name"
                type="text"
                required
                maxLength={BLUEPRINT_LIMITS.maxNameLength}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Pistachio Cortado"
                className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
              />
            </div>

            <div>
              <label htmlFor="mi-category" className="block text-xs font-medium text-[#141312] mb-1">
                Category
              </label>
              <select
                id="mi-category"
                value={category}
                onChange={(e) => setCategory(e.target.value as MenuCategory)}
                className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
              >
                {(Object.keys(CATEGORY_LABELS) as MenuCategory[]).map((cat) => (
                  <option key={cat} value={cat}>
                    {CATEGORY_LABELS[cat]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="mi-price" className="block text-xs font-medium text-[#141312] mb-1">
                Price (USD)
              </label>
              <input
                id="mi-price"
                type="number"
                step="0.05"
                min="0.50"
                max="500"
                required
                value={priceDollars}
                onChange={(e) => setPriceDollars(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="mi-desc" className="block text-xs font-medium text-[#141312] mb-1">
              Description
            </label>
            <textarea
              id="mi-desc"
              rows={2}
              required
              maxLength={BLUEPRINT_LIMITS.maxDescriptionLength}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Short description of ingredients and preparation..."
              className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
            />
          </div>

          <div>
            <label htmlFor="mi-notes" className="block text-xs font-medium text-[#141312] mb-1">
              Tasting notes (optional)
            </label>
            <input
              id="mi-notes"
              type="text"
              maxLength={BLUEPRINT_LIMITS.maxTastingNotesLength}
              value={tastingNotes}
              onChange={(e) => setTastingNotes(e.target.value)}
              placeholder="e.g. Dark chocolate, roasted almond, citrus"
              className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="mi-prep" className="block text-xs font-medium text-[#141312] mb-1">
                Prep time (minutes)
              </label>
              <input
                id="mi-prep"
                type="number"
                min="1"
                max="60"
                required
                value={prepMinutes}
                onChange={(e) => setPrepMinutes(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
              />
            </div>

            <div>
              <label htmlFor="mi-sort" className="block text-xs font-medium text-[#141312] mb-1">
                Display order
              </label>
              <input
                id="mi-sort"
                type="number"
                min="0"
                max="1000"
                value={sortOrder}
                onChange={(e) => setSortOrder(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="mi-tags" className="block text-xs font-medium text-[#141312] mb-1">
              Dietary labels (comma separated, max 4)
            </label>
            <input
              id="mi-tags"
              type="text"
              value={tagsInput}
              onChange={(e) => setTagsInput(e.target.value)}
              placeholder="e.g. Vegan, Dairy-Free"
              className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
            />
          </div>

          <div>
            <label htmlFor="mi-preset" className="block text-xs font-medium text-[#141312] mb-1">
              Card visual
            </label>
            <select
              id="mi-preset"
              value={IMAGE_PRESETS.some((p) => p.value === imageUrl) ? imageUrl : '__custom__'}
              onChange={(e) => {
                if (e.target.value !== '__custom__') setImageUrl(e.target.value);
              }}
              className="w-full px-3 py-2 text-sm bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332] mb-2"
            >
              {IMAGE_PRESETS.map((preset) => (
                <option key={preset.label} value={preset.value}>
                  {preset.label}
                </option>
              ))}
              {!IMAGE_PRESETS.some((p) => p.value === imageUrl) && (
                <option value="__custom__">Custom image URL</option>
              )}
            </select>
            <input
              type="text"
              maxLength={BLUEPRINT_LIMITS.maxImageUrlLength}
              value={imageUrl}
              onChange={(e) => setImageUrl(e.target.value)}
              placeholder="Or paste an image URL (leave blank for editorial card)"
              className="w-full px-3 py-2 text-xs font-mono bg-[#F8F8F6] border border-[#E4E2DC] rounded-md focus:outline-none focus:border-[#1B4332]"
            />
          </div>

          <div className="flex items-center gap-6 pt-1">
            <label className="inline-flex items-center gap-2 text-sm text-[#141312] cursor-pointer">
              <input
                type="checkbox"
                checked={available}
                onChange={(e) => setAvailable(e.target.checked)}
                className="accent-[#1B4332] w-4 h-4"
              />
              Available to order
            </label>
            <label className="inline-flex items-center gap-2 text-sm text-[#141312] cursor-pointer">
              <input
                type="checkbox"
                checked={featured}
                onChange={(e) => setFeatured(e.target.checked)}
                className="accent-[#1B4332] w-4 h-4"
              />
              Featured item
            </label>
          </div>

          {error && (
            <p className="text-xs text-[#991B1B] bg-[#FEF2F2] border border-[#FCA5A5] rounded-md px-3 py-2">
              {error}
            </p>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E4E2DC] bg-[#F8F8F6] flex items-center justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium text-[#141312] border border-[#E4E2DC] rounded-md bg-white hover:bg-[#F1F0EC]"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 text-sm font-medium text-white bg-[#1B4332] rounded-md hover:bg-[#143225] disabled:opacity-50"
          >
            {saving ? 'Saving...' : existingItem ? 'Save Changes' : 'Add Item'}
          </button>
        </div>
      </form>
    </div>
  );
}
