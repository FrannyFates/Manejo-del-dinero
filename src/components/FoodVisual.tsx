import { useState } from 'react';
import {
  Apple,
  Beef,
  Candy,
  Croissant,
  CupSoda,
  Milk,
  Wheat,
} from 'lucide-react';
import { FoodCategory } from '../types/store';
import { resolveAssetUrl } from '../utils/assets';

interface FoodVisualProps {
  name: string;
  category: FoodCategory;
  imageUrl?: string;
  className?: string;
  compact?: boolean;
}

const CATEGORY_VISUALS: Record<
  FoodCategory,
  { bg: string; iconColor: string; Icon: typeof Apple }
> = {
  'Frutas y Verduras': {
    bg: 'bg-emerald-50',
    iconColor: 'text-emerald-700',
    Icon: Apple,
  },
  Bebidas: {
    bg: 'bg-indigo-50',
    iconColor: 'text-indigo-700',
    Icon: CupSoda,
  },
  'Dulces y Chocolates': {
    bg: 'bg-pink-50',
    iconColor: 'text-pink-700',
    Icon: Candy,
  },
  Lácteos: {
    bg: 'bg-sky-50',
    iconColor: 'text-sky-700',
    Icon: Milk,
  },
  Panadería: {
    bg: 'bg-amber-50',
    iconColor: 'text-amber-700',
    Icon: Croissant,
  },
  'Granos y Despensa': {
    bg: 'bg-stone-100',
    iconColor: 'text-stone-700',
    Icon: Wheat,
  },
  Proteínas: {
    bg: 'bg-rose-50',
    iconColor: 'text-rose-700',
    Icon: Beef,
  },
};

export function FoodVisual({
  name,
  category,
  imageUrl,
  className = '',
  compact = false,
}: FoodVisualProps) {
  const [hasError, setHasError] = useState(false);
  const [trackedUrl, setTrackedUrl] = useState(imageUrl);
  if (trackedUrl !== imageUrl) {
    setTrackedUrl(imageUrl);
    setHasError(false);
  }
  const { bg, iconColor, Icon } = CATEGORY_VISUALS[category];

  if (imageUrl && !hasError) {
    const resolvedSrc = resolveAssetUrl(imageUrl);
    const isCutoutAsset = imageUrl.includes('assets/aistudio/');
    return (
      <div
        className={`relative overflow-hidden ${
          isCutoutAsset ? 'bg-white' : 'bg-slate-100'
        } ${className}`}
      >
        <img
          src={resolvedSrc}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setHasError(true)}
          className={`h-full w-full transition-transform duration-300 group-hover:scale-[1.03] ${
            isCutoutAsset
              ? compact
                ? 'object-contain p-1'
                : 'object-contain p-3'
              : 'object-cover'
          }`}
        />
      </div>
    );
  }

  return (
    <div
      className={`flex flex-col items-center justify-center ${bg} ${className}`}
      aria-label={`${name} (${category})`}
    >
      <Icon
        className={`${iconColor} ${compact ? 'h-5 w-5' : 'h-10 w-10'}`}
        strokeWidth={1.6}
      />
      {!compact && (
        <span className="mt-2 px-3 text-center text-xs font-medium text-slate-600 line-clamp-1">
          {category}
        </span>
      )}
    </div>
  );
}
