FROM node:24-alpine AS build
WORKDIR /build
COPY package.json build.mjs ./
COPY src/*.js src/*.css src/page.html ./src/
COPY assets/DMSans_400Regular.ttf assets/DMSans_700Bold.ttf assets/DM-Sans-OFL.txt assets/NotoNaskhArabic-Regular.ttf assets/NotoSansDevanagari-Regular.ttf assets/Noto-OFL.txt ./assets/
RUN node build.mjs

FROM node:24-alpine AS production
WORKDIR /app
ENV NODE_ENV=production LISTEN_ALL=1 PORT=8787
COPY --from=build /build/dist/ ./dist/
COPY server/main.mjs server/handler.mjs server/headers.mjs ./server/
USER node
EXPOSE 8787
HEALTHCHECK --interval=30s --timeout=5s --start-period=5s --retries=3 CMD ["node","-e","fetch('http://127.0.0.1:'+process.env.PORT+'/healthz').then(r=>process.exit(r.ok?0:1)).catch(()=>process.exit(1))"]
CMD ["node","server/main.mjs"]
