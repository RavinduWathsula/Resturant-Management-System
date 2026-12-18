import { HeroSection } from '../../features/public/components/HeroSection';
import { PublicHeader } from '../../features/public/components/PublicHeader';
import { MenuShowcase } from '../../features/public/components/MenuShowcase';
import { SpecialOffersSection } from '../../features/public/components/SpecialOffersSection';
import './home-page.css';

export function HomePage() {
  return (
    <div className="public-site public-home">
      <PublicHeader />
      <HeroSection />
      <MenuShowcase />
      <SpecialOffersSection />
    </div>
  );
}
