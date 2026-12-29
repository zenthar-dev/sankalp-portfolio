import ChoiceScreen from '@/components/choice-screen/ChoiceScreen';

export const metadata = {
  title: 'Zenthar — Select Your Experience',
  description: 'Select between Experienced View and Normal View.',
  openGraph: {
    title: 'Zenthar — Select Your Experience',
    description: 'Select between Experienced View and Normal View.',
    images: [
      {
        url: '/media/sakura-shrine-poster.png',
        width: 960,
        height: 540,
        alt: 'Sakura Shrine landscape preview',
      },
    ],
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Zenthar — Select Your Experience',
    description: 'Select between Experienced View and Normal View.',
    images: ['/media/sakura-shrine-poster.png'],
  },
};

export default function SelectExperiencePage() {
  return <ChoiceScreen />;
}
