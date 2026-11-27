// Yazı dosyalarının üst kısmındaki (frontmatter) alanlar. Otomasyon bu alanlarla yazar.
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const yazilar = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/yazilar' }),
  schema: z.object({
    baslik: z.string(),
    aciklama: z.string(),
    tarih: z.coerce.date(),
    etiketler: z.array(z.string()).default([]),
  }),
});

export const collections = { yazilar };
