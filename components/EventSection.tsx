import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { WeddingEvent } from '../types';
import ComingSoonDialog from './ComingSoonDialog';

interface EventSectionProps {
  event: WeddingEvent;
  reversed?: boolean;
}

// Pulls the short reel ID out of a canonical Instagram reel URL, which is
// what the /embed/ endpoint needs. Returns null for /share/ redirect links,
// in which case the reel is opened on Instagram instead of embedded.
function extractReelId(url: string | undefined): string | null {
  if (!url) return null;
  const match = url.match(/instagram\.com\/reel\/([^/?#]+)/);
  return match ? match[1] : null;
}

const EventSection: React.FC<EventSectionProps> = ({ event, reversed }) => {
  const [isGalleryOpen, setIsGalleryOpen] = useState(false);
  const [isMapOpen, setIsMapOpen] = useState(false);
  const [isReelOpen, setIsReelOpen] = useState(false);
  const [isNoticeOpen, setIsNoticeOpen] = useState(false);
  const [lightboxImages, setLightboxImages] = useState<string[]>([]);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  // Events still ahead of us open a notice rather than a gallery.
  const photosPending = event.photosPending === true;
  const displayImages = photosPending ? [] : event.eventImages || [];
  const hasValidAddress = event.address && event.address.toLowerCase() !== 'to be communicated';
  // Null when the stored URL is a /share/... redirect: in that case we cannot
  // embed, so the button falls back to opening the reel on Instagram.
  const reelEmbedId = useMemo(() => extractReelId(event.instagramReelUrl), [event.instagramReelUrl]);

  const closeLightbox = useCallback(() => {
    setLightboxImages([]);
    setLightboxIndex(null);
  }, []);

  const goToPrev = useCallback(() => {
    if (lightboxIndex !== null && lightboxImages.length > 1) {
      setLightboxIndex((lightboxIndex - 1 + lightboxImages.length) % lightboxImages.length);
    }
  }, [lightboxIndex, lightboxImages.length]);

  const goToNext = useCallback(() => {
    if (lightboxIndex !== null && lightboxImages.length > 1) {
      setLightboxIndex((lightboxIndex + 1) % lightboxImages.length);
    }
  }, [lightboxIndex, lightboxImages.length]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        closeLightbox();
        setIsMapOpen(false);
        setIsReelOpen(false);
      }
      if (lightboxIndex !== null) {
        if (e.key === 'ArrowLeft') goToPrev();
        if (e.key === 'ArrowRight') goToNext();
      }
    };

    if (lightboxIndex !== null || isMapOpen || isReelOpen) {
      document.addEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = 'unset';
    };
  }, [lightboxIndex, isMapOpen, isReelOpen, closeLightbox, goToPrev, goToNext]);

  const openMainImage = () => {
    if (event.image) {
      setLightboxImages([event.image]);
      setLightboxIndex(0);
    }
  };

  const openCarousel = (idx: number) => {
    setLightboxImages(displayImages);
    setLightboxIndex(idx);
  };

  const closeMapModal = () => {
    setIsMapOpen(false);
  };

  const getMapSearchUrl = () => {
    const query = encodeURIComponent(`${event.venue}, ${event.address}`);
    return `https://www.openstreetmap.org/search?query=${query}#map=15`;
  };

  return (
    <section
      id={event.id}
      className="py-24 overflow-hidden bg-white even:bg-amber-50/30 border-b border-amber-100/50 scroll-mt-24"
    >
      <div className="container mx-auto px-6">
        <div className={`flex flex-col ${reversed ? 'md:flex-row-reverse' : 'md:flex-row'} items-center gap-12`}>
          <div className="w-full md:w-1/2 relative">
            <div
              className={`${event.id === 'introduction' ? 'aspect-[4/5]' : 'aspect-[4/3]'} rounded-2xl overflow-hidden shadow-2xl cursor-pointer bg-amber-50`}
              onClick={openMainImage}
            >
              <img
                src={event.image}
                alt={event.title}
                className="w-full h-full object-contain transform hover:scale-105 transition-transform duration-700"
              />
            </div>
            <div className={`absolute -bottom-6 ${reversed ? '-left-6' : '-right-6'} bg-white p-8 rounded-xl shadow-xl hidden lg:block border border-amber-100`}>
              <div className="text-amber-600 font-serif text-3xl mb-1">{event.date.split(',')[0]}</div>
              <div className="text-gray-400 uppercase tracking-[0.2em] text-xs font-semibold">{event.time}</div>
            </div>
          </div>

          <div className="w-full md:w-1/2 space-y-8">
            <div className="space-y-2">
              <h2 className="text-4xl md:text-5xl font-serif text-gray-900">{event.title}</h2>
              <div className="h-1 w-20 bg-amber-500 rounded-full"></div>
            </div>

            <p className="text-gray-600 leading-relaxed text-lg italic">
              "{event.description}"
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4">
              <div className="space-y-1">
                <span className="text-[10px] uppercase tracking-widest text-amber-600 font-bold">Venue</span>
                <p className="text-gray-800 font-medium">{event.venue}</p>
                <div className="flex items-center gap-2">
                  <p className="text-gray-500 text-sm">{event.address}</p>
                  {hasValidAddress && (
                    <button
                      onClick={() => setIsMapOpen(true)}
                      className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-amber-100 hover:bg-amber-200 text-amber-600 transition-colors"
                      aria-label="View on map"
                      title="View on map"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z" />
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                    </button>
                  )}
                </div>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] uppercase tracking-widest text-amber-600 font-bold">Theme</span>
                <p className="text-gray-800 font-medium">{event.theme}</p>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] uppercase tracking-widest text-amber-600 font-bold">Dress Code</span>
                <p className="text-gray-800 font-medium">{event.dressCode}</p>
              </div>
              <div className="space-y-1">
                <span className="text-[10px] uppercase tracking-widest text-amber-600 font-bold">Colors</span>
                <div className="flex gap-2 items-center mt-1">
                  {event.colors.map(color => (
                    <span key={color} className="text-xs bg-gray-100 px-2 py-1 rounded border border-gray-200 text-gray-700">
                      {color}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="pt-8 flex flex-wrap gap-4">
               {(photosPending || displayImages.length > 0) && (
                 <button
                   onClick={() => (photosPending ? setIsNoticeOpen(true) : setIsGalleryOpen(!isGalleryOpen))}
                   className="inline-flex items-center gap-2 border-2 border-amber-500 text-amber-600 px-10 py-4 rounded-full font-bold uppercase tracking-widest text-sm hover:bg-amber-50 transition-all shadow-md active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
                 >
                   {!photosPending && isGalleryOpen ? 'Close Highlights' : 'View Highlights'}
                   <svg className={`w-4 h-4 transition-transform duration-300 ${!photosPending && isGalleryOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                     <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M19 9l-7 7-7-7" />
                   </svg>
                 </button>
               )}
               {event.instagramReelUrl && (
                 reelEmbedId ? (
                   <button
                     type="button"
                     onClick={() => setIsReelOpen(true)}
                     className="inline-flex items-center gap-2 border-2 border-amber-500 text-amber-600 px-10 py-4 rounded-full font-bold uppercase tracking-widest text-sm hover:bg-amber-50 transition-all shadow-md active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
                     aria-label={`Watch our ${event.title} Instagram Reel`}
                   >
                     <InstagramGlyph />
                     Watch Instagram Reel
                   </button>
                 ) : (
                   // /share/... URLs can't be embedded, so open on Instagram directly.
                   <a
                     href={event.instagramReelUrl}
                     target="_blank"
                     rel="noopener noreferrer"
                     className="inline-flex items-center gap-2 border-2 border-amber-500 text-amber-600 px-10 py-4 rounded-full font-bold uppercase tracking-widest text-sm hover:bg-amber-50 transition-all shadow-md active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 focus-visible:ring-offset-2"
                     aria-label={`Watch our ${event.title} Instagram Reel`}
                   >
                     <InstagramGlyph />
                     Watch Instagram Reel
                   </a>
                 )
               )}
             </div>
          </div>
        </div>

        {/* Collapsible Gallery, skipped entirely while photos are pending */}
        {!photosPending && (
        <div className={`mt-12 overflow-hidden transition-all duration-700 ease-in-out ${isGalleryOpen ? 'max-h-[3000px] opacity-100' : 'max-h-0 opacity-0'}`}>
          <div className="bg-amber-50/50 p-8 rounded-3xl border border-amber-100">
            <div className="flex justify-center items-center mb-8 px-4">
              <h3 className="text-2xl font-serif text-amber-800 italic">{event.title} Highlights</h3>
            </div>

            {displayImages.length > 0 ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {displayImages.map((url, idx) => (
                  <div
                    key={idx}
                    onClick={() => openCarousel(idx)}
                    className="group relative aspect-video rounded-xl overflow-hidden shadow-lg border-4 border-white transform transition-all duration-300 hover:scale-105 hover:rotate-1 cursor-pointer"
                  >
                    <img src={url} alt={`${event.title} snapshot ${idx + 1}`} className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity" />
                  </div>
                ))}
              </div>
            ) : (
              <div className="max-w-2xl mx-auto p-6 md:p-8 lg:p-10 bg-gradient-to-br from-amber-50 to-amber-100/50 rounded-2xl border border-amber-200 shadow-lg">
                <div className="flex flex-col items-center justify-center text-center space-y-4">
                  <div className="w-16 h-16 md:w-20 md:h-20 rounded-full bg-amber-200 flex items-center justify-center mb-2">
                    <svg className="w-8 h-8 md:w-10 md:h-10 text-amber-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
                    </svg>
                  </div>
                  <h3 className="text-xl md:text-2xl lg:text-3xl font-serif text-gray-900 font-semibold">
                    Pictures Will Be Available After Event
                  </h3>
                  <p className="text-sm md:text-base text-gray-600 max-w-md">
                    We're excited to share our special moments with you. Check back here after our celebration to view all the beautiful memories we'll create together.
                  </p>
                </div>
              </div>
            )}
          </div>
        </div>
        )}
      </div>

      <ComingSoonDialog
        isOpen={isNoticeOpen}
        onClose={() => setIsNoticeOpen(false)}
        title="Not quite yet"
        message={
          event.photosPendingMessage ||
          `The ${event.title} has not happened yet. Photos from the day will show up right here afterwards, so do check back.`
        }
      />

      {/* Carousel Lightbox Modal */}
      {lightboxIndex !== null && lightboxImages.length > 0 && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4"
          onClick={closeLightbox}
        >
          <button
            onClick={closeLightbox}
            className="absolute top-4 right-4 text-white hover:text-amber-400 transition-colors z-10"
            aria-label="Close"
          >
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          {lightboxImages.length > 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); goToPrev(); }}
              className="absolute left-4 md:left-8 z-10 w-12 h-12 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/30 text-white transition-colors"
              aria-label="Previous image"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          )}

          <div
            className="relative max-w-7xl max-h-full w-full h-full flex items-center justify-center"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxImages[lightboxIndex]}
              alt={event.title}
              className="max-w-full max-h-full object-contain rounded-lg"
            />

            <div className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/80 to-transparent p-8 text-center">
              <p className="text-white font-medium text-lg">{event.title}</p>
              {lightboxImages.length > 1 && (
                <p className="text-amber-400 text-sm mt-1">{lightboxIndex + 1} / {lightboxImages.length}</p>
              )}
            </div>
          </div>

          {lightboxImages.length > 1 && (
            <button
              onClick={(e) => { e.stopPropagation(); goToNext(); }}
              className="absolute right-4 md:right-8 z-10 w-12 h-12 flex items-center justify-center rounded-full bg-white/10 hover:bg-white/30 text-white transition-colors"
              aria-label="Next image"
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 5l7 7-7 7" />
              </svg>
            </button>
          )}
        </div>
      )}

      {/* Instagram Reel Modal. Vertical player sized to feel native on a phone
          and sit comfortably on desktop. "Open on Instagram" below is the
          reliable path when the embed shows a sign-in overlay. */}
      {isReelOpen && reelEmbedId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 animate-in fade-in duration-200"
          onClick={() => setIsReelOpen(false)}
        >
          <button
            onClick={() => setIsReelOpen(false)}
            className="absolute top-4 right-4 text-white hover:text-amber-400 transition-colors z-10"
            aria-label="Close reel"
          >
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <div
            className="relative w-full max-w-md h-[85vh] max-h-[800px] bg-white rounded-2xl overflow-hidden shadow-2xl flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <iframe
              src={`https://www.instagram.com/reel/${reelEmbedId}/embed/`}
              className="flex-1 w-full border-0"
              allowFullScreen
              scrolling="no"
              allow="autoplay; encrypted-media; picture-in-picture; web-share"
              title={`${event.title} Instagram Reel`}
            />
            <a
              href={event.instagramReelUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="block p-3 bg-amber-50 border-t border-amber-100 text-center text-sm text-amber-700 font-medium hover:bg-amber-100 transition-colors"
            >
              Open on Instagram
            </a>
          </div>
        </div>
      )}

      {/* Map Modal */}
      {isMapOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 animate-in fade-in duration-200"
          onClick={closeMapModal}
        >
          <button
            onClick={closeMapModal}
            className="absolute top-4 right-4 text-white hover:text-amber-400 transition-colors z-10"
            aria-label="Close map"
          >
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>

          <div
            className="relative w-full max-w-4xl bg-white rounded-2xl overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 bg-amber-50 border-b border-amber-100">
              <h3 className="text-lg font-serif text-gray-900">{event.venue}</h3>
              <p className="text-sm text-gray-600">{event.address}</p>
            </div>

            <div className="aspect-video w-full bg-gray-100">
              <iframe
                src={`https://www.google.com/maps?q=${encodeURIComponent(event.venue + ', ' + event.address)}&output=embed`}
                className="w-full h-full border-0"
                title={`Map of ${event.venue}`}
                loading="lazy"
                allowFullScreen
              />
            </div>

            <div className="p-4 bg-amber-50 border-t border-amber-100 flex justify-between items-center">
              <p className="text-xs text-gray-500">Map data © OpenStreetMap contributors</p>
              <a
                href={getMapSearchUrl()}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-2 text-sm text-amber-600 hover:text-amber-700 font-medium"
              >
                Open in OpenStreetMap
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                </svg>
              </a>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

// Standard public Instagram glyph. Used by both the button and (potentially)
// other surfaces that want to brand an outbound link.
const InstagramGlyph: React.FC = () => (
  <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.163c3.204 0 3.584.012 4.849.07 3.26.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.265.058-1.644.07-4.849.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" />
  </svg>
);

export default EventSection;
