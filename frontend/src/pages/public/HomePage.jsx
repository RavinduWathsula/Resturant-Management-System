import { HeroSection } from '../../features/public/components/HeroSection';
import { MovingFoodGallery } from '../../features/public/components/MovingFoodGallery';
import { PublicHeader } from '../../features/public/components/PublicHeader';
import { MenuShowcase } from '../../features/public/components/MenuShowcase';
import { SignatureDishesSection } from '../../features/public/components/SignatureDishesSection';
import { SpecialOffersSection } from '../../features/public/components/SpecialOffersSection';
import { StoryAndBenefits } from '../../features/public/components/StoryAndBenefits';
import { GallerySection } from '../../features/public/components/GallerySection';
import { TestimonialsSection } from '../../features/public/components/TestimonialsSection';
import { ReservationContact } from '../../features/public/components/ReservationContact';
import { PublicFooter } from '../../features/public/components/PublicFooter';
import { PublicRestaurantProvider } from '../../features/public/PublicRestaurantContext';
import './home-page.css';
import '../../styles/editorial-art-direction.css';

export function HomePage() {
  return (
    <PublicRestaurantProvider>
      <div className="public-site public-home">
        <PublicHeader />
        <main>
          <HeroSection />
          <MovingFoodGallery />
          <StoryAndBenefits />
          <MenuShowcase />
          <SignatureDishesSection />
          <SpecialOffersSection />
          <GallerySection />
          <TestimonialsSection />
          <ReservationContact />
        </main>
        <PublicFooter />
      </div>
    </PublicRestaurantProvider>
  );
}
