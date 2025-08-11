import { Hero } from '@/components/Home/Hero'
import { FeaturedAPIs } from '@/components/Home/FeaturedAPIs'
import { GettingStarted } from '@/components/Home/GettingStarted'
import { Stats } from '@/components/Home/Stats'

export default function HomePage() {
  return (
    <div>
      <Hero />
      <Stats />
      <FeaturedAPIs />
      <GettingStarted />
    </div>
  )
}