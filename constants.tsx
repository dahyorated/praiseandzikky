import { WeddingEvent, GalleryImage } from './types';

export const BANK_DETAILS = {
  bankName: "Pocketapp",
  accountNumber: "3379278108",
  accountName: "Praise and Ezekiel",
  message: "Your presence is our greatest gift, but if you wish to honor us with a monetary token, it would be deeply appreciated as we start our new chapter together."
};

export const WEDDING_EVENTS: WeddingEvent[] = [
  {
    id: 'proposal',
    title: 'The Proposal',
    date: 'December 3rd 2025',
    time: 'Sunset, 7:00 PM',
    venue: 'Twin Waters',
    address: 'Lekki, Lagos',
    dressCode: 'Summer Dinner',
    colors: ['Biege', 'White'],
    theme: 'Under the Stars',
    description: 'Where Ezekiel got on one knee and Praise said yes to forever.',
    instagramReelUrl: 'https://www.instagram.com/reel/DV_gMRRjI2k/',
    image: 'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/proposal/KCLI1532.jpg',
    eventImages: [
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/proposal/IMG_5103.JPG',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/proposal/IMG_5159.jpeg',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/proposal/KCL12222.jpeg',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/proposal/KCLI1532.jpg',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/proposal/KCLI1629.jpg',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/proposal/KCLI1670%20copy.jpg'
    ]
  },
  {
    id: 'introduction',
    title: 'Introduction Ceremony',
    date: 'March 17th 2026',
    time: 'i:00 PM (No African time)',
    venue: 'Chief M.I Aboaba Residence',
    address: 'Magodo, Lagos',
    dressCode: 'Simple Native',
    colors: ['Any Color'],
    theme: 'Two Families, One Path',
    description: 'The formal meeting of our families. A beautiful blend of heritage, respect, and the beginning of a lifelong union.',
    instagramReelUrl: 'https://www.instagram.com/reel/DYZaZFAu5Lb/',
    image: 'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/intro/IMG_9208.JPG',
    eventImages: [
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/intro/IMG_8972.JPG',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/intro/IMG_8974.JPG',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/intro/IMG_8979.JPG',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/intro/IMG_8981.JPG',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/intro/IMG_9208.JPG',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/intro/IMG_9212.JPG',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/intro/IMG_9213.JPG',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/intro/IMG_9214.JPG'
    ]
  },
  {
    id: 'civil',
    title: 'Civil Wedding',
    date: 'March 18th 2026',
    time: '9:00 AM (No African time)',
    venue: 'Canvas Concept Space',
    address: '36 Rasheed Alaba Williams Street, Lekki Phase 1, Lagos',
    dressCode: 'Semi Formal',
    colors: ['Black with a Touch of White'],
    theme: 'Legal & Loyal',
    description: 'A quiet, intimate exchange of vows before the law. Signed, sealed, and delivered in love. With an intimate dinner to follow.',
    instagramReelUrl: 'https://www.instagram.com/reel/DhiPIushDW9/',
    image: 'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/Civil/civil-wedding.png',
    eventImages: [
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/Civil/Praise&EzekielCivil0486.jpg',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/Civil/Praise&EzekielCivil0492.jpg',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/Civil/Praise&EzekielCivil0509.jpg',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/Civil/Praise&EzekielCivil1193.jpg',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/Civil/Praise&EzekielCivil1197.jpg',
      'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/Civil/Praise&EzekielCivil1179.jpg'
    ]
  },
  {
    id: 'white',
    title: 'White Wedding',
    date: 'January 28th 2027',
    time: '8:00 AM',
    venue: 'This Great House',
    address: '9 Bolaji Benson St, Ikorodu Lagos',
    dressCode: 'Classy and Elegant',
    colors: ['Any Color'],
    theme: 'The Elegant Union',
    description: 'The Christian celebration. A walk down the aisle, a promise before God and each other in the presence of family and friends.',
    image: 'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/White/white-wedding.png',
    photosPending: true
  },
  {
    id: 'traditional',
    title: 'Traditional Wedding and Reception',
    date: 'January 28th 2027',
    time: '12:00 PM',
    venue: 'AQUILA EVENTS HUB,',
    address: 'NO 40 TOS BENSON ROAD IKORODU, LAGOS',
    dressCode: 'Native Attire (Aso-Ebi)',
    colors: ['Champagne Gold', 'Sage Green'],
    theme: 'Cultural Grandeur',
    description: 'Celebrating our roots with music, dance, and centuries-old traditions. A vibrant explosion of culture. Grand finale reception to follow.',
    image: 'https://pyrecreststorage.blob.core.windows.net/praiseandzikky/Trad/traditional-reception.png',
    photosPending: true
  }
];

export const GALLERY: GalleryImage[] = [
  { url: 'https://sgaiservices.blob.core.windows.net/wedding/IMG_7376.jpg', caption: 'Out for Family', category: 'ceremony' },
  { url: 'https://sgaiservices.blob.core.windows.net/wedding/IMG_7495.jpg', caption: 'Ebony Life', category: 'outing' },
  { url: 'https://sgaiservices.blob.core.windows.net/wedding/IMG_7529.jpg', caption: 'One Asian restaurent like that', category: 'outing' },
];
