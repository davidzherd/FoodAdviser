DROP TABLE "meal_images" CASCADE;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "image_public_id" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "password_hash" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "theme" text;--> statement-breakpoint
ALTER TABLE "users" ADD COLUMN "locale" text;