'use client';

import dynamic from 'next/dynamic';
import 'tldraw/tldraw.css';

const TldrawEditor = dynamic(
  () => import('tldraw').then((mod) => mod.Tldraw),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-full w-full items-center justify-center bg-hearth-cream/60 text-sm font-medium text-hearth-bark">
        Loading multiplayer whiteboard…
      </div>
    ),
  }
);

interface TldrawCanvasProps {
  roomId: string;
}

export function TldrawCanvas({ roomId }: TldrawCanvasProps) {
  return (
    <div className="relative h-full w-full overflow-hidden rounded-2xl border border-hearth-stone bg-white shadow-card">
      <TldrawEditor persistenceKey={`hearth-room-board-${roomId}`} />
    </div>
  );
}
