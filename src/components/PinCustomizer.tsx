'use client';

import { PIN_COLOR_VALUES, PinColor, PinStyle } from '@/types/game';
import { Check } from 'lucide-react';
import { cn } from '@/lib/utils';

interface PinCustomizerProps {
  selectedColor: PinColor;
  selectedStyle: PinStyle;
  onColorChange: (color: PinColor) => void;
  onStyleChange: (style: PinStyle) => void;
}

const PIN_STYLES: Array<{ value: PinStyle; label: string; icon: string }> = [
  { value: 'default', label: 'Teardrop', icon: '📍' },
  { value: 'circle', label: 'Circle', icon: '⭕' },
  { value: 'star', label: 'Star', icon: '⭐' },
  { value: 'diamond', label: 'Diamond', icon: '💎' },
  { value: 'square', label: 'Square', icon: '🟦' },
  { value: 'heart', label: 'Heart', icon: '❤️' },
];

export function PinCustomizer({
  selectedColor,
  selectedStyle,
  onColorChange,
  onStyleChange,
}: PinCustomizerProps) {
  const colors = Object.entries(PIN_COLOR_VALUES) as [PinColor, string][];

  return (
    <div className="space-y-6">
      {/* Color Selection */}
      <div>
        <h3 className="text-sm font-medium mb-3">Pin Color</h3>
        <div className="grid grid-cols-4 gap-3">
          {colors.map(([colorKey, colorValue]) => (
            <button
              key={colorKey}
              onClick={() => onColorChange(colorKey)}
              className={cn(
                'relative h-12 rounded-lg border-2 transition-all',
                selectedColor === colorKey
                  ? 'border-foreground ring-2 ring-offset-2 ring-offset-background ring-foreground/20'
                  : 'border-border hover:border-foreground/50'
              )}
              style={{ backgroundColor: colorValue }}
              aria-label={`${colorKey} pin`}
            >
              {selectedColor === colorKey && (
                <div className="absolute inset-0 flex items-center justify-center">
                  <Check className="w-5 h-5 text-white drop-shadow-lg" strokeWidth={3} />
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Style Selection */}
      <div>
        <h3 className="text-sm font-medium mb-3">Pin Style</h3>
        <div className="grid grid-cols-3 gap-2">
          {PIN_STYLES.map(({ value, label, icon }) => (
            <button
              key={value}
              onClick={() => onStyleChange(value)}
              className={cn(
                'flex flex-col items-center gap-1.5 p-3 rounded-lg border-2 transition-all',
                selectedStyle === value
                  ? 'border-foreground bg-muted'
                  : 'border-border hover:border-foreground/50 hover:bg-muted/50'
              )}
            >
              <span className="text-2xl">{icon}</span>
              <span className="text-xs font-medium">{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Preview */}
      <div className="p-4 bg-muted rounded-lg">
        <div className="flex items-center justify-between">
          <span className="text-sm text-muted-foreground">Preview:</span>
          <div
            className="w-8 h-8 rounded-full shadow-lg"
            style={{ backgroundColor: PIN_COLOR_VALUES[selectedColor] }}
          />
        </div>
      </div>
    </div>
  );
}
