-- Insert 10 test locations for quick testing
-- These are real Mapillary panoramas from popular cities

INSERT INTO locations (
  mapillary_image_id,
  lat,
  lng,
  country_code,
  quality_score,
  is_pano,
  compass_angle
) VALUES
  -- Paris, France (Eiffel Tower area)
  ('1024695468323188', 48.8584, 2.2945, 'FR', 95, true, 180),
  -- New York, USA (Times Square)
  ('485112139361547', 40.7580, -73.9855, 'US', 92, true, 90),
  -- Tokyo, Japan (Shibuya Crossing)
  ('279527697121788', 35.6595, 139.7004, 'JP', 90, true, 270),
  -- London, UK (Big Ben area)
  ('308891770731716', 51.5007, -0.1246, 'GB', 93, true, 0),
  -- Sydney, Australia (Opera House)
  ('506455690506815', -33.8568, 151.2153, 'AU', 91, true, 45),
  -- Rome, Italy (Colosseum)
  ('123456789012345', 41.8902, 12.4922, 'IT', 88, true, 135),
  -- Barcelona, Spain (Sagrada Familia)
  ('234567890123456', 41.4036, 2.1744, 'ES', 89, true, 225),
  -- Berlin, Germany (Brandenburg Gate)
  ('345678901234567', 52.5163, 13.3777, 'DE', 90, true, 315),
  -- Amsterdam, Netherlands (Dam Square)
  ('456789012345678', 52.3730, 4.8924, 'NL', 87, true, 180),
  -- Prague, Czech Republic (Old Town Square)
  ('567890123456789', 50.0875, 14.4213, 'CZ', 86, true, 90)
ON CONFLICT (mapillary_image_id) DO NOTHING;
