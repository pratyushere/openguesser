/**
 * Preload an image by creating an Image object
 * Returns a promise that resolves when the image is loaded
 */
export function preloadImage(url: string): Promise<void> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve();
    img.onerror = () => reject(new Error(`Failed to preload image: ${url}`));
    img.src = url;
  });
}

/**
 * Preload multiple images in parallel
 */
export async function preloadImages(urls: string[]): Promise<void> {
  try {
    await Promise.all(urls.map(url => preloadImage(url)));
  } catch (error) {
    console.error('Error preloading images:', error);
    // Don't throw - preloading is an enhancement, not critical
  }
}

/**
 * Preload Mapillary panorama image
 * Mapillary images are accessed via specific URLs based on image_id
 */
export function preloadMapillaryImage(imageId: string, size = 2048): Promise<void> {
  const url = `https://images.mapillary.com/${imageId}/thumb-${size}.jpg`;
  return preloadImage(url);
}

/**
 * Prefetch JSON data using fetch with low priority
 */
export async function prefetchData(url: string): Promise<void> {
  try {
    await fetch(url, {
      priority: 'low',
      // @ts-expect-error - priority is not in TypeScript types yet but supported by browsers
      importance: 'low',
    });
  } catch (error) {
    console.error('Error prefetching data:', error);
    // Don't throw - prefetching is an enhancement
  }
}
