ALTER TABLE `auditEvents` ADD `previousHash` varchar(128);
ALTER TABLE `auditEvents` ADD `chainHash` varchar(128) NOT NULL DEFAULT '';
