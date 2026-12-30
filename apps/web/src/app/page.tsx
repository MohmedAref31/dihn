import type { Metadata } from 'next';
import { LandingPage } from '../components/landing/landing-page';

export const metadata: Metadata = {
  title: 'ذِهن · مساحة عربية هادئة للتركيز لعقول ADHD',
  description:
    'فرّغ ذهنك، ابدأ بخطوة دقيقتين، احمِ تركيزك وسط التشتت، واستأنف بلا ذنب. مساعد تنفيذي خارجي وعقل ثانٍ عربي مجاني ويعمل على الويب والهاتف (PWA).',
  alternates: {
    canonical: '/',
  },
  openGraph: {
    title: 'ذِهن · حين تزدحم الأفكار، خطوة واحدة هادئة تكفي',
    description:
      'مساعد تنفيذي خارجي عربي مبني لعقول ADHD ولكل ذهن مثقل بالمهام. تفريغ ذهني، شرارة دقيقتين، وضع النفق، ومراجعة بلا ذنب.',
    type: 'website',
    locale: 'ar_EG',
    siteName: 'ذِهن',
    url: '/',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'ذِهن · مساحة عربية هادئة للتركيز',
    description:
      'عقل ثانٍ عربي مبني لعقول ADHD — فرّغ ذهنك، ابدأ بدقيقتين، واستأنف بلا ذنب.',
  },
};

export default function HomePage() {
  return <LandingPage />;
}
