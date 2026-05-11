import { defineConfig } from 'astro/config';

import cloudflare from '@astrojs/cloudflare';

export default defineConfig({
  output: 'static',
  compressHTML: true,

  image: {
    service: {
      entrypoint: 'astro/assets/services/sharp'
    }
  },

  devToolbar: {
    enabled: false
  },

  adapter: cloudflare()
});