ALTER TABLE "artistes" ADD COLUMN "ville" text;--> statement-breakpoint
ALTER TABLE "artistes" ADD COLUMN "genres" text[] DEFAULT '{}' NOT NULL;--> statement-breakpoint
ALTER TABLE "artistes" ADD COLUMN "bio" text;--> statement-breakpoint
ALTER TABLE "artistes" ADD COLUMN "liens" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "artistes" ADD COLUMN "photo_cle" text;--> statement-breakpoint
ALTER TABLE "artistes" ADD COLUMN "banniere_cle" text;