CREATE DATABASE IF NOT EXISTS youtube_analytics
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE youtube_analytics;

CREATE TABLE IF NOT EXISTS channel_readings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  channel_id VARCHAR(64) NOT NULL,
  channel_title VARCHAR(255) NOT NULL,
  subscriber_count BIGINT UNSIGNED NULL,
  youtube_view_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
  view_count BIGINT UNSIGNED NULL,
  view_count_source VARCHAR(32) NOT NULL,
  video_count INT UNSIGNED NOT NULL DEFAULT 0,
  average_views_per_video DECIMAL(18, 2) NULL,
  source VARCHAR(32) NOT NULL DEFAULT 'dashboard_web',
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_channel_recorded (channel_id, recorded_at)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS video_readings (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  channel_reading_id BIGINT UNSIGNED NOT NULL,
  video_id VARCHAR(32) NOT NULL,
  title VARCHAR(500) NOT NULL,
  view_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
  like_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
  comment_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
  published_at DATETIME NULL,
  recorded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_video_recorded (video_id, recorded_at),
  CONSTRAINT fk_video_reading_channel
    FOREIGN KEY (channel_reading_id) REFERENCES channel_readings(id)
    ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS system_events (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  event_type VARCHAR(64) NOT NULL,
  source VARCHAR(32) NOT NULL DEFAULT 'dashboard_web',
  status ENUM('success', 'warning', 'error') NOT NULL,
  message TEXT NULL,
  channel_reading_id BIGINT UNSIGNED NULL,
  occurred_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (id),
  INDEX idx_event_time (occurred_at),
  CONSTRAINT fk_event_channel_reading
    FOREIGN KEY (channel_reading_id) REFERENCES channel_readings(id)
    ON DELETE SET NULL
) ENGINE=InnoDB;
