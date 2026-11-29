/**
 * Mock data for development when database is not available
 * This allows the app to run without Supabase setup
 */

export const MOCK_LOCATIONS = [
  // Paris, France
  { id: '1', mapillary_image_id: '1024695468323188', lat: 48.8566, lng: 2.3522, country_code: 'FR' },
  // New York, USA
  { id: '2', mapillary_image_id: '485112139361547', lat: 40.7128, lng: -74.0060, country_code: 'US' },
  // Tokyo, Japan
  { id: '3', mapillary_image_id: '279527697121788', lat: 35.6762, lng: 139.6503, country_code: 'JP' },
  // London, UK
  { id: '4', mapillary_image_id: '308891770731716', lat: 51.5074, lng: -0.1278, country_code: 'GB' },
  // Sydney, Australia
  { id: '5', mapillary_image_id: '506455690506815', lat: -33.8688, lng: 151.2093, country_code: 'AU' },
];

export const USE_MOCK_DATA = 
  process.env.NEXT_PUBLIC_SUPABASE_URL?.includes('your-project') ||
  process.env.NEXT_PUBLIC_SUPABASE_URL === undefined;
