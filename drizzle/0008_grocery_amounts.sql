ALTER TABLE "grocery_items" ADD COLUMN "quantity" double precision;--> statement-breakpoint
ALTER TABLE "grocery_items" ADD COLUMN "unit" text DEFAULT 'pcs' NOT NULL;