-- Migration: Add arrivalDateTime column to event_vehicles table
ALTER TABLE `event_vehicles` ADD COLUMN IF NOT EXISTS `arrivalDateTime` varchar(50) NULL AFTER `driverCpf`;
