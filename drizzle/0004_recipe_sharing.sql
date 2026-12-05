ALTER TYPE "public"."meal_origin" ADD VALUE 'shared';--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "is_public" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "recipes" ADD COLUMN "share_token" text DEFAULT replace(gen_random_uuid()::text, '-', '') NOT NULL;--> statement-breakpoint
ALTER TABLE "recipes" ADD CONSTRAINT "recipes_share_token_unique" UNIQUE("share_token");