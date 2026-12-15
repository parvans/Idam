'use client';

import { useParams } from 'next/navigation';
import { WorkspaceShell } from '@/components/workspace/WorkspaceShell';

export default function WorkspacePage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? 'hearth-hq';

  return <WorkspaceShell workspaceSlug={slug} />;
}
