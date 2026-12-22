import {defineConfig} from 'vite'
import tailwind from '@tailwindcss/vite'
import {VitePWA} from 'vite-plugin-pwa'
export default defineConfig({plugins:[tailwind(),VitePWA({registerType:'autoUpdate',manifest:{name:'RIFT//RUNNER',short_name:'Rift Runner',theme_color:'#07090d',icons:[{src:'/mark.svg',sizes:'any',type:'image/svg+xml'}]},workbox:{maximumFileSizeToCacheInBytes:6000000,globPatterns:['**/*.{js,css,html,woff2,svg}']}})]})
