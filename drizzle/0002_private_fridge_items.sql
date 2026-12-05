ALTER TABLE "ingredients" DROP CONSTRAINT "ingredients_key_unique";--> statement-breakpoint
ALTER TABLE "ingredients" ADD COLUMN "image_public_id" text;--> statement-breakpoint
ALTER TABLE "ingredients" ADD COLUMN "owner_id" text;--> statement-breakpoint
ALTER TABLE "ingredients" ADD CONSTRAINT "ingredients_owner_id_users_id_fk" FOREIGN KEY ("owner_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "ingredients_shared_key_unique" ON "ingredients" USING btree ("key") WHERE "ingredients"."owner_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "ingredients_owner_key_unique" ON "ingredients" USING btree ("owner_id","key") WHERE "ingredients"."owner_id" is not null;