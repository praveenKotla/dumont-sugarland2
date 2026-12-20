import { getLiveMenu } from '@/lib/cloverMenu';
import DumontStorefront from '@/components/DumontStorefront';

export const revalidate = 300; // Refresh Clover prices every 5 minutes

export default async function HomePage() {
  const menu = await getLiveMenu();
  return <DumontStorefront initialMenu={menu} />;
}
