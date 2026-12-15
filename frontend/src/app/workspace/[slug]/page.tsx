'use client';

import { useParams } from 'next/navigation';
import { WorkspaceShell } from '@/components/workspace/WorkspaceShell';

export default function WorkspacePage() {
  const params = useParams<{ slug: string }>();
  const slug = params?.slug ?? 'idam-hq';

  return <WorkspaceShell workspaceSlug={slug} />;
}
