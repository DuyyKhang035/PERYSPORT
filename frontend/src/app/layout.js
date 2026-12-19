import { Be_Vietnam_Pro } from 'next/font/google';
import './globals.css';
import { CartProvider } from '@/lib/cart-context';

const beVietnamPro = Be_Vietnam_Pro({
  subsets: ['latin', 'vietnamese'],
  weight: ['400', '500', '600', '700', '800'],
  variable: '--font-be-vietnam',
  display: 'swap',
});

export const metadata = {
  title: 'PERY SPORT | Giày Thể Thao Nam Chính Hãng',
  description: 'PERY SPORT chuyên bán lẻ giày thể thao nam: giày chạy bộ, tập gym, đi bộ, bóng rổ và sneaker. Đặt hàng trực tuyến, giao hàng toàn quốc.',
  keywords: 'giày thể thao nam, pery sport, giày chạy bộ nam, giày tập gym, sneaker nam',
  openGraph: {
    title: 'PERY SPORT | Giày Thể Thao Nam Chính Hãng',
    description: 'PERY SPORT chuyên bán lẻ giày thể thao nam chính hãng. Giao hàng toàn quốc, hỗ trợ đổi trả.',
    url: 'https://perysport.vn',
    siteName: 'PERY SPORT',
    locale: 'vi_VN',
    type: 'website',
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="vi" className={beVietnamPro.variable}>
      <body className="font-sans antialiased min-h-screen flex flex-col bg-white text-slate-900 selection:bg-[#F97316] selection:text-white">
        <CartProvider>
          {children}
        </CartProvider>
      </body>
    </html>
  );
}
