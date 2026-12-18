import { HeroSection } from '../../features/public/components/HeroSection';
import { PublicHeader } from '../../features/public/components/PublicHeader';
import './home-page.css';

export function HomePage() {
  return (
    <div className="public-site public-home">
      <PublicHeader />
      <HeroSection />
    </div>
  );
}
