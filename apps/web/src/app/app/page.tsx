import type { Metadata } from 'next';
import { CockpitWorkspace } from '../../components/cockpit-workspace';

export const metadata: Metadata = {
  title: 'مساحتك · ذِهن',
};

export default function AppWorkspacePage() {
  return <CockpitWorkspace />;
}
