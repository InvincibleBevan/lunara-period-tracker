CREATE TABLE `lunara_secure_backups` (
	`id` int AUTO_INCREMENT NOT NULL,
	`userId` int NOT NULL,
	`formatVersion` int NOT NULL,
	`salt` varchar(64) NOT NULL,
	`nonce` varchar(64) NOT NULL,
	`ciphertext` longtext NOT NULL,
	`revision` int NOT NULL,
	`updatedAt` timestamp NOT NULL DEFAULT (now()) ON UPDATE CURRENT_TIMESTAMP,
	CONSTRAINT `lunara_secure_backups_id` PRIMARY KEY(`id`),
	CONSTRAINT `lunara_secure_backups_userId_unique` UNIQUE(`userId`)
);
--> statement-breakpoint
ALTER TABLE `lunara_secure_backups` ADD CONSTRAINT `lunara_secure_backups_userId_users_id_fk` FOREIGN KEY (`userId`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;