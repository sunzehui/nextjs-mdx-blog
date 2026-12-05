import RightSide from '@/components/layout/right-side'
import Footer from '../../components/layout/footer'
import Header from '../../components/layout/header'
import { PropsWithChildren } from 'react'

export default async function RootLayout({
  children,
}: PropsWithChildren) {
  return (
    <>
      <Header />
      <main className='flex blog-container mx-auto flex-col sm:flex-row'>
          <div className="content flex-1 min-w-0">
            {children}
          </div>
          <RightSide />
      </main>
      <Footer />

    </>
  )
}


