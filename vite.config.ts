import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  assetsInclude: ['**/*.bin', '**/*.glb'],
  // 圖和聲音各自一個檔案，每張地圖一包，需要時才下載
  build: { target: 'es2022', assetsInlineLimit: 0, chunkSizeWarningLimit: 6000 },
  test: {
    include: ['tests/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      // 純邏輯一定要有測試；需要顯示卡的 3D 程式由 e2e 實際開瀏覽器檢查
      include: [
        'src/rules/**',
        'src/ai/**',
        'src/app/{closet,session,table,narration,resultView,storage,chatter,touches,offers,fresh,mischief,lines,strangers,backup}.ts',
        'src/ui/{clips,spread}.ts',
        'src/scene/town/{ground,road,vehicle,traffic,rides}.ts',
        'src/scene/town/wide/{survey,close,ways,bounds}.ts',
        'src/scene/layout.ts',
        'src/scene/handLayout.ts',
        'src/scene/{view,cast,walker,collide,terrain,nearby,follow,route}.ts',
        'src/scene/people/{performer,habits}.ts',
        'src/scene/{fists,parkour,fall,breath,routine,combat,guard,knock,lounge,pond,swim,ballistics,cover,sidle,closeup}.ts',
        'src/scene/town/hijack.ts',
        'src/scene/props/{catalog,ground,tumble,pieces,props}.ts',
        'src/street/**',
      ],
      thresholds: { statements: 95, branches: 90, functions: 95, lines: 95 },
    },
  },
});
