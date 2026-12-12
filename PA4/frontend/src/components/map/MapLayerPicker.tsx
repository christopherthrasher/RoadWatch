"use client";

import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { Building2, Layers, Map as MapIcon, Mountain, Satellite } from "lucide-react";
import { MAP_VIEWS, type MapView } from "@/components/map/mapStyles";

const ICONS: Record<MapView, typeof MapIcon> = {
  default: MapIcon,
  satellite: Satellite,
  terrain: Mountain,
  buildings: Building2,
};

interface MapLayerPickerProps {
  view: MapView;
  onChange: (view: MapView) => void;
}

export function MapLayerPicker({ view, onChange }: MapLayerPickerProps) {
  const current = MAP_VIEWS.find((v) => v.id === view);

  return (
    <Popover className="relative">
      <PopoverButton className="flex items-center gap-2 rounded-lg border border-main-border bg-main-surface px-3 py-2 text-sm font-medium text-main-text shadow-md hover:bg-main-bg-secondary focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary">
        <Layers className="size-4" aria-hidden />
        <span className="hidden sm:inline">{current?.label}</span>
        <span className="sr-only sm:hidden">Map type: {current?.label}</span>
      </PopoverButton>

      <PopoverPanel
        anchor={{ to: "bottom start", gap: 8 }}
        className="z-20 w-64 rounded-xl border border-main-border bg-main-surface p-2 shadow-xl focus:outline-none"
      >
        {({ close }) => (
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Map type">
            {MAP_VIEWS.map(({ id, label }) => {
              const Icon = ICONS[id];
              const active = id === view;
              return (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => {
                    onChange(id);
                    close();
                  }}
                  className={`flex flex-col items-center gap-1.5 rounded-lg border p-3 text-xs font-medium transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-main-primary ${
                    active
                      ? "border-main-primary bg-main-accent text-main-primary"
                      : "border-main-border text-main-text hover:bg-main-bg-secondary"
                  }`}
                >
                  <Icon className="size-5" aria-hidden />
                  {label}
                </button>
              );
            })}
          </div>
        )}
      </PopoverPanel>
    </Popover>
  );
}
