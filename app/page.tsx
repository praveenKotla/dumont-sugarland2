import menuData from '@/data/menu.json';
import DumontStorefront, { MenuData } from '@/components/DumontStorefront';

export default function HomePage() {
  return <DumontStorefront initialMenu={menuData as MenuData} />;
}
