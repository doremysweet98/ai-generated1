import { defineCollection, z } from 'astro:content';

const blog = defineCollection({
  schema: z.object({
    title: z.string(),
    date: z.date(),
    description: z.string().optional(),
    coverImage: z.string().optional(),
    published: z.boolean().optional().default(true),
  }),
});

export const collections = { blog };
