import {defineConfig} from '@playwright/test'
const baseURL=process.env.SITE_URL || 'http://127.0.0.1:4173'
export default defineConfig({
  testDir:'./tests',
  use:{baseURL, contextOptions:{reducedMotion:'reduce'}, launchOptions:{args:['--enable-unsafe-swiftshader']}},
  webServer:process.env.SITE_URL ? undefined : {
    command:'npm run preview -- --host 127.0.0.1 --port 4173 --strictPort',url:baseURL
  }
})
