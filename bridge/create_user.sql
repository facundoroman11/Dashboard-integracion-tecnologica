-- Replace the password placeholder before running this in MySQL Workbench.
-- The bridge needs INSERT only; it cannot read, update, or delete project data.
CREATE USER IF NOT EXISTS 'wokwi_writer'@'127.0.0.1'
  IDENTIFIED BY 'admin123!';

GRANT INSERT ON youtube_analytics.channel_readings
  TO 'wokwi_writer'@'127.0.0.1';

GRANT INSERT ON youtube_analytics.system_events
  TO 'wokwi_writer'@'127.0.0.1';
