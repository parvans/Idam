'use client';

import { useRef, useState } from 'react';
import {
  Check,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';
import {
  DEFAULT_OFFICE_LAYOUT,
  type Desk,
  type FloorplanLayout,
  type Zone,
  type ZoneType,
} from '@hearth/shared';
import { useWorkspaceStore } from '@/store/useWorkspaceStore';
import { hearthApi } from '@/adapters/apiClient';

const SNAP = 20;
const snap = (v: number) => Math.round(v / SNAP) * SNAP;

type SelectedItem =
  | { kind: 'ZONE'; id: string }
  | { kind: 'DESK'; id: string }
  | null;

export function SpaceBuilderEditor() {
  const layout = useWorkspaceStore((s) => s.layout);
  const updateLayout = useWorkspaceStore((s) => s.updateLayout);

  const [draft, setDraft] = useState<FloorplanLayout>(() => structuredClone(layout));
  const [selected, setSelected] = useState<SelectedItem>(null);
  const [savedBanner, setSavedBanner] = useState(false);

  const boardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    kind: 'ZONE' | 'DESK';
    id: string;
    offsetX: number;
    offsetY: number;
  } | null>(null);

  const toWorld = (clientX: number, clientY: number) => {
    const rect = boardRef.current?.getBoundingClientRect();
    if (!rect) return { x: 0, y: 0 };
    return {
      x: ((clientX - rect.left) / rect.width) * draft.worldWidth,
      y: ((clientY - rect.top) / rect.height) * draft.worldHeight,
    };
  };

  const addZone = (type: Exclude<ZoneType, 'OPEN_FLOOR'>) => {
    const id = `${type.toLowerCase()}-${Date.now()}`;
    const names: Record<typeof type, string> = {
      HUDDLE_MAT: 'New Huddle Mat',
      QUIET_ZONE: 'New Quiet Zone',
      MEETING_ROOM: 'New Meeting Room',
      WATERCOOLER: 'New Lounge',
    };
    const newZone: Zone = {
      id,
      name: names[type],
      type,
      isolatedAudio: type === 'MEETING_ROOM',
      x: 780,
      y: 660,
      width: type === 'HUDDLE_MAT' ? 260 : 420,
      height: type === 'HUDDLE_MAT' ? 200 : 320,
    };
    setDraft((prev) => ({ ...prev, zones: [...prev.zones, newZone] }));
    setSelected({ kind: 'ZONE', id });
  };

  const addDesk = () => {
    const id = `desk-${Date.now()}`;
    const newDesk: Desk = {
      id,
      ownerName: 'New Teammate',
      x: 840,
      y: 340,
      width: 120,
      height: 68,
      trinkets: ['plant'],
    };
    setDraft((prev) => ({ ...prev, desks: [...prev.desks, newDesk] }));
    setSelected({ kind: 'DESK', id });
  };

  const selectedZone =
    selected?.kind === 'ZONE'
      ? draft.zones.find((z) => z.id === selected.id) ?? null
      : null;
  const selectedDesk =
    selected?.kind === 'DESK'
      ? draft.desks.find((d) => d.id === selected.id) ?? null
      : null;

  const handleSave = () => {
    updateLayout(draft);
    void hearthApi.saveLayout(draft.workspaceSlug, draft);
    setSavedBanner(true);
    setTimeout(() => setSavedBanner(false), 2200);
  };

  const handleReset = () => {
    const fresh = structuredClone(DEFAULT_OFFICE_LAYOUT);
    setDraft(fresh);
    updateLayout(fresh);
    setSelected(null);
  };

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-hearth-stone bg-white p-4 shadow-card">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => addZone('HUDDLE_MAT')}
            className="inline-flex items-center gap-1 rounded-xl bg-amber-100 px-3 py-1.5 text-xs font-semibold text-amber-950 hover:bg-amber-200"
          >
            <Plus className="h-3.5 w-3.5" />
            Huddle Mat
          </button>
          <button
            type="button"
            onClick={() => addZone('QUIET_ZONE')}
            className="inline-flex items-center gap-1 rounded-xl bg-sky-100 px-3 py-1.5 text-xs font-semibold text-sky-950 hover:bg-sky-200"
          >
            <Plus className="h-3.5 w-3.5" />
            Quiet Zone
          </button>
          <button
            type="button"
            onClick={() => addZone('MEETING_ROOM')}
            className="inline-flex items-center gap-1 rounded-xl bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-950 hover:bg-rose-200"
          >
            <Plus className="h-3.5 w-3.5" />
            Meeting Room
          </button>
          <button
            type="button"
            onClick={addDesk}
            className="inline-flex items-center gap-1 rounded-xl bg-hearth-sand px-3 py-1.5 text-xs font-semibold text-hearth-ink hover:bg-hearth-stone"
          >
            <Plus className="h-3.5 w-3.5" />
            Desk
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 rounded-xl border border-hearth-stone px-3 py-1.5 text-xs font-semibold text-hearth-bark hover:bg-hearth-cream"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Reset Default
          </button>
          <button
            type="button"
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl bg-hearth-ember px-4 py-1.5 text-xs font-semibold text-white shadow-sm hover:opacity-95"
          >
            <Check className="h-3.5 w-3.5" />
            {savedBanner ? 'Saved to Studio!' : 'Save Floorplan'}
          </button>
        </div>
      </div>

      {/* Drag-and-Drop Blueprint + Inspector */}
      <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
        <div
          ref={boardRef}
          onPointerMove={(e) => {
            const dragging = dragRef.current;
            if (!dragging) return;
            const pt = toWorld(e.clientX, e.clientY);
            const nextX = Math.max(20, snap(pt.x - dragging.offsetX));
            const nextY = Math.max(20, snap(pt.y - dragging.offsetY));

            if (dragging.kind === 'ZONE') {
              setDraft((prev) => ({
                ...prev,
                zones: prev.zones.map((z) =>
                  z.id === dragging.id ? { ...z, x: nextX, y: nextY } : z
                ),
              }));
            } else {
              setDraft((prev) => ({
                ...prev,
                desks: prev.desks.map((d) =>
                  d.id === dragging.id ? { ...d, x: nextX, y: nextY } : d
                ),
              }));
            }
          }}
          onPointerUp={() => {
            dragRef.current = null;
          }}
          onPointerLeave={() => {
            dragRef.current = null;
          }}
          className="relative aspect-[2400/1600] w-full overflow-hidden rounded-3xl border border-hearth-stone bg-[#faf6ef] shadow-card select-none"
        >
          {/* Zones */}
          {draft.zones
            .filter((z) => z.type !== 'OPEN_FLOOR')
            .map((zone) => {
              const isSelected = selected?.kind === 'ZONE' && selected.id === zone.id;
              const palette: Record<string, string> = {
                QUIET_ZONE: 'border-sky-400 bg-sky-100/70 text-sky-950',
                MEETING_ROOM: 'border-amber-500 bg-amber-100/70 text-amber-950',
                HUDDLE_MAT: 'border-orange-400 bg-orange-100/70 text-orange-950',
                WATERCOOLER: 'border-emerald-400 bg-emerald-100/70 text-emerald-950',
              };
              return (
                <div
                  key={zone.id}
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    const pt = toWorld(e.clientX, e.clientY);
                    setSelected({ kind: 'ZONE', id: zone.id });
                    dragRef.current = {
                      kind: 'ZONE',
                      id: zone.id,
                      offsetX: pt.x - zone.x,
                      offsetY: pt.y - zone.y,
                    };
                  }}
                  style={{
                    left: `${(zone.x / draft.worldWidth) * 100}%`,
                    top: `${(zone.y / draft.worldHeight) * 100}%`,
                    width: `${(zone.width / draft.worldWidth) * 100}%`,
                    height: `${(zone.height / draft.worldHeight) * 100}%`,
                  }}
                  className={`absolute cursor-move rounded-2xl border-2 p-2 text-[11px] font-bold transition ${
                    palette[zone.type] ?? 'border-hearth-stone bg-white/70'
                  } ${isSelected ? 'ring-2 ring-hearth-ink' : ''}`}
                >
                  <span className="truncate block">{zone.name}</span>
                </div>
              );
            })}

          {/* Desks */}
          {draft.desks.map((desk) => {
            const isSelected = selected?.kind === 'DESK' && selected.id === desk.id;
            return (
              <div
                key={desk.id}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  const pt = toWorld(e.clientX, e.clientY);
                  setSelected({ kind: 'DESK', id: desk.id });
                  dragRef.current = {
                    kind: 'DESK',
                    id: desk.id,
                    offsetX: pt.x - desk.x,
                    offsetY: pt.y - desk.y,
                  };
                }}
                style={{
                  left: `${(desk.x / draft.worldWidth) * 100}%`,
                  top: `${(desk.y / draft.worldHeight) * 100}%`,
                  width: `${(desk.width / draft.worldWidth) * 100}%`,
                  height: `${(desk.height / draft.worldHeight) * 100}%`,
                }}
                className={`absolute flex cursor-move items-center justify-center rounded-lg border border-[#b09675] bg-[#e6d3ba] px-1 text-[10px] font-bold text-hearth-ink shadow-sm ${
                  isSelected ? 'ring-2 ring-hearth-ember' : ''
                }`}
              >
                <span className="truncate">{desk.ownerName ?? 'Desk'}</span>
              </div>
            );
          })}
        </div>

        {/* Right Property & Audio Radius Inspector */}
        <div className="space-y-4 rounded-3xl border border-hearth-stone bg-white p-5 shadow-card">
          <h3 className="text-sm font-bold text-hearth-ink">Blueprint Inspector</h3>

          {selectedZone ? (
            <div className="space-y-3 text-xs">
              <p className="font-semibold text-hearth-ember">Zone: {selectedZone.type}</p>
              <label className="block space-y-1">
                <span className="font-medium text-hearth-bark">Zone Name</span>
                <input
                  type="text"
                  value={selectedZone.name}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      zones: prev.zones.map((z) =>
                        z.id === selectedZone.id ? { ...z, name: e.target.value } : z
                      ),
                    }))
                  }
                  className="w-full rounded-xl border border-hearth-stone px-3 py-1.5 text-sm"
                />
              </label>

              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="font-medium text-hearth-bark">Width</span>
                  <input
                    type="number"
                    step={20}
                    min={160}
                    max={1200}
                    value={selectedZone.width}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        zones: prev.zones.map((z) =>
                          z.id === selectedZone.id
                            ? { ...z, width: Number(e.target.value) || 200 }
                            : z
                        ),
                      }))
                    }
                    className="w-full rounded-xl border border-hearth-stone px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>
                <label className="space-y-1">
                  <span className="font-medium text-hearth-bark">Height</span>
                  <input
                    type="number"
                    step={20}
                    min={140}
                    max={900}
                    value={selectedZone.height}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        zones: prev.zones.map((z) =>
                          z.id === selectedZone.id
                            ? { ...z, height: Number(e.target.value) || 180 }
                            : z
                        ),
                      }))
                    }
                    className="w-full rounded-xl border border-hearth-stone px-2.5 py-1.5 font-mono text-xs"
                  />
                </label>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDraft((prev) => ({
                    ...prev,
                    zones: prev.zones.filter((z) => z.id !== selectedZone.id),
                  }));
                  setSelected(null);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-hearth-rose/10 py-2 font-semibold text-hearth-rose"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Zone
              </button>
            </div>
          ) : selectedDesk ? (
            <div className="space-y-3 text-xs">
              <p className="font-semibold text-hearth-ember">Desk Assignment</p>
              <label className="block space-y-1">
                <span className="font-medium text-hearth-bark">Assigned Owner</span>
                <input
                  type="text"
                  value={selectedDesk.ownerName ?? ''}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      desks: prev.desks.map((d) =>
                        d.id === selectedDesk.id ? { ...d, ownerName: e.target.value } : d
                      ),
                    }))
                  }
                  className="w-full rounded-xl border border-hearth-stone px-3 py-1.5 text-sm"
                />
              </label>

              <button
                type="button"
                onClick={() => {
                  setDraft((prev) => ({
                    ...prev,
                    desks: prev.desks.filter((d) => d.id !== selectedDesk.id),
                  }));
                  setSelected(null);
                }}
                className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-hearth-rose/10 py-2 font-semibold text-hearth-rose"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Remove Desk
              </button>
            </div>
          ) : (
            <p className="rounded-xl bg-hearth-cream p-3 text-xs text-hearth-bark/80">
              Drag any zone or desk on the floorplan to rearrange your studio, or click one to
              edit its dimensions.
            </p>
          )}

          <div className="space-y-3 border-t border-hearth-stone/70 pt-4 text-xs">
            <p className="font-bold text-hearth-ink">Spatial Audio Radii</p>
            <label className="block space-y-1">
              <div className="flex justify-between">
                <span>Full-Volume Radius (rMin)</span>
                <span className="font-mono">{draft.audioRadiusMin}px</span>
              </div>
              <input
                type="range"
                min={50}
                max={160}
                value={draft.audioRadiusMin}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, audioRadiusMin: Number(e.target.value) }))
                }
                className="w-full accent-hearth-ember"
              />
            </label>

            <label className="block space-y-1">
              <div className="flex justify-between">
                <span>Falloff Cutoff (rMax)</span>
                <span className="font-mono">{draft.audioRadiusMax}px</span>
              </div>
              <input
                type="range"
                min={220}
                max={520}
                value={draft.audioRadiusMax}
                onChange={(e) =>
                  setDraft((prev) => ({ ...prev, audioRadiusMax: Number(e.target.value) }))
                }
                className="w-full accent-hearth-ember"
              />
            </label>
          </div>
        </div>
      </div>
    </div>
  );
}
